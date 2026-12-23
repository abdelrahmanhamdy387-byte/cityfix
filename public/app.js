const $ = s => document.querySelector(s), V = s => $(s).value;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
async function api(path, body, method = body ? 'POST' : 'GET') {
  const r = await fetch('/api' + path, { method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + sessionStorage.token }, body: body && JSON.stringify(body) });
  const d = await r.json(); if (!r.ok) throw Object.assign(new Error(d.error), d); return d;
}
onunhandledrejection = e => alert(e.reason.message);
const row = (text, ...btns) => `<div class="row">${text}<br>${btns.join('')}</div>`;
const btn = (label, code) => `<button onclick="${code}">${label}</button>`;
const input = (id, ph, type = 'text') => `<input id="${id}" placeholder="${ph}" type="${type}">`;
const opts = a => a.map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('');
const act = async (path, body, method) => { await api(path, body, method); show(current); };
let current, point;
const pages = {
  async Login() { return input('name','Name (new account)') + input('email','Email') + input('pw','Password','password') + '<br>' + btn('Log in','login()') + btn('Create account','register()'); },
  async 'New report'() {
    return `<select id="cat">${opts(await api('/categories'))}</select>${input('desc','Describe the problem')}<p>Tap the map to set the location.</p><div id="map"></div>${btn('Send report','send()')}`;
  },
  async Map() { return '<div id="map"></div>'; },
  async 'My reports'() { return (await api('/reports/mine')).map(r => row(`#${r.id} ${esc(r.description)}: <b>${r.status}</b>`, btn('History', `hist(${r.id})`), r.status === 'RESOLVED' ? btn('Rate', `rate(${r.id})`) : '')).join('') || 'No reports yet. Send your first one.'; },
  async Notifications() { return (await api('/notifications')).map(n => row(esc(n.message))).join('') || 'Nothing new.'; },
  async Profile() { const u = await api('/profile'); return `<input id="name" value="${esc(u.name)}"><input id="phone" value="${esc(u.phone)}" placeholder="Phone">` + btn('Save', "act('/profile',{name:V('#name'),phone:V('#phone')},'PUT')"); },
  async Triage() {
    const [list, t] = [await api('/triage'), await api('/technicians')];
    return list.map(r => row(`#${r.id} ${esc(r.description)} (${r.status})`, ...(r.status === 'SUBMITTED'
      ? [btn('Approve', `act('/triage/${r.id}',{approve:true,priority:'HIGH'})`), btn('Reject', `act('/triage/${r.id}',{approve:false})`)]
      : [`<select id="t${r.id}">${opts(t)}</select>`, btn('Assign', `act('/workorders',{report_id:${r.id},technician_id:V('#t${r.id}')})`)]))).join('') || 'Queue is empty.';
  },
  async Jobs() { return (await api('/jobs')).map(j => row(`#${j.report_id} ${esc(j.description)} (${j.status}) <a href="https://www.google.com/maps?q=${j.lat},${j.lng}" target="_blank">Location</a>`,
    j.status === 'ASSIGNED' ? btn('Start', `act('/jobs/${j.id}',{action:'start'})`) : input('n'+j.id,'Completion note') + btn('Complete', `act('/jobs/${j.id}',{action:'complete',note:V('#n${j.id}')})`))).join('') || 'No open jobs.'; },
  async Dashboard() { const a = await api('/analytics'); return a.byStatus.map(s => row(`${s.status}: ${s.count}`)).join('') + row('Average rating: ' + (a.rating ?? 'none yet')); },
  async Users() { return (await api('/users')).map(u => row(`${esc(u.email)} (${u.role}${u.suspended ? ', suspended' : ''})`, btn(u.suspended ? 'Restore' : 'Suspend', `act('/users/${u.id}',{role:'${u.role}',suspended:${!u.suspended}},'PUT')`))).join(''); },
  async Setup() { const d = await api('/departments'); return input('dn','New department') + btn('Add',"act('/departments',{name:V('#dn')})") + '<br>' + input('cn','New category') + `<select id="dep">${opts(d)}</select>` + btn('Add',"act('/categories',{name:V('#cn'),department_id:V('#dep')})"); },
  async Moderation() { return (await api('/flags')).map(f => row(`Report #${f.report_id}: ${esc(f.reason)}`, btn('Remove report', `act('/flags/${f.id}',{remove:true})`), btn('Keep', `act('/flags/${f.id}',{})`))).join('') || 'No flags.'; }
};
const menus = { citizen: ['New report','My reports','Map','Notifications','Profile'], dispatcher: ['Triage','Map','Profile'], technician: ['Jobs','Profile'], admin: ['Dashboard','Users','Setup','Moderation','Profile'] };
async function show(p) {
  current = p; point = null;
  $('#nav').innerHTML = (menus[sessionStorage.role] || []).map(x => btn(x, `show('${x}')`)).join('') + (sessionStorage.role ? btn('Log out','sessionStorage.clear();show(\'Login\')') : '');
  $('#m').innerHTML = `<h2>${p}</h2>` + await pages[p]();
  if (!$('#map')) return;
  const map = L.map('map').setView([31.2, 29.92], 12);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap' }).addTo(map);
  if (p === 'Map') for (const r of await api('/map')) L.marker([r.lat, r.lng]).addTo(map).bindPopup(`${esc(r.category)}: ${esc(r.description)}<br>${r.status}, ${r.supports} supports<br>` + (sessionStorage.role === 'citizen' ? btn('Support', `act('/reports/${r.id}/support',{})`) + btn('Flag', `flag(${r.id})`) : ''));
  else { const m = L.marker([31.2, 29.92]); map.on('click', e => { point = e.latlng; m.setLatLng(point).addTo(map); }); }
}
async function login() { const d = await api('/login', { email: V('#email'), password: V('#pw') }); Object.assign(sessionStorage, d); show(menus[d.role][0]); }
async function register() { await api('/register', { name: V('#name'), email: V('#email'), password: V('#pw') }); await login(); }
async function send(force) {
  if (!point) return alert('Tap the map first');
  try { await api('/reports', { category_id: V('#cat'), description: V('#desc'), lat: point.lat, lng: point.lng, force }); show('My reports'); }
  catch (e) { if (!e.duplicate) throw e; if (confirm(e.message + '. Send anyway?')) { const p = send(true); await p; } }
}
async function hist(id) { alert((await api(`/reports/${id}/history`)).map(h => h.status + '  ' + new Date(h.at).toLocaleString()).join('\n')); }
async function rate(id) { const s = prompt('Stars from 1 to 5'); if (s) await act(`/reports/${id}/rating`, { stars: +s }); }
async function flag(id) { const reason = prompt('Why are you flagging this?'); if (reason) await act(`/reports/${id}/flag`, { reason }); }
show(sessionStorage.role ? menus[sessionStorage.role][0] : 'Login');
