// Execution, Analytics, User Management, Moderation
const r = require('express').Router(), { q, setStatus } = require('../db'), auth = require('../auth');
const tech = auth('technician'), admin = auth('admin');
r.get('/jobs', tech, async (req, res) => res.json(await q(`select w.*, r.description, r.lat, r.lng from workorders w join reports r on r.id=w.report_id
  where technician_id=$1 and w.status<>'DONE' and r.status<>'REMOVED'`, [req.user.id])));
r.post('/jobs/:id', tech, async (req, res) => {
  const done = req.body.action === 'complete';
  if (done && !req.body.note) return res.status(400).json({ error: 'Completion note required' });
  const [w] = await q('update workorders set status=$3, note=$4 where id=$1 and technician_id=$2 and status=$5 returning report_id',
    [req.params.id, req.user.id, done ? 'DONE' : 'STARTED', req.body.note, done ? 'STARTED' : 'ASSIGNED']);
  if (!w) return res.status(409).json({ error: 'Job cannot change from this status' });
  await setStatus(w.report_id, done ? 'RESOLVED' : 'IN_PROGRESS'); res.json({});
});
r.get('/analytics', admin, async (req, res) => res.json({
  byStatus: await q('select status, count(*) from reports group by status'),
  rating: (await q('select round(avg(stars),1) average from ratings'))[0].average }));
r.get('/users', admin, async (req, res) => res.json(await q('select id,name,email,role,suspended from users order by id')));
r.put('/users/:id', admin, async (req, res) => {
  if (+req.params.id === req.user.id) return res.status(400).json({ error: 'You cannot change your own account' });
  await q('update users set role=$2, suspended=$3 where id=$1', [req.params.id, req.body.role, req.body.suspended]); res.json({});
});
r.post('/reports/:id/flag', auth('citizen'), async (req, res) => { await q('insert into flags(report_id,reason) values($1,$2)', [req.params.id, req.body.reason]); res.json({}); });
r.get('/flags', admin, async (req, res) => res.json(await q('select * from flags where not resolved')));
r.post('/flags/:id', admin, async (req, res) => {
  const [f] = await q('update flags set resolved=true where id=$1 returning report_id', [req.params.id]);
  if (f && req.body.remove) await setStatus(f.report_id, 'REMOVED'); res.json({});
});
module.exports = r;
