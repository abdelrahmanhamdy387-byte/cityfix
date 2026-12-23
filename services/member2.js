// Authentication, Profile, Report, Tracking
const r = require('express').Router(), bcrypt = require('bcryptjs'), jwt = require('jsonwebtoken');
const { q, setStatus } = require('../db'), auth = require('../auth');
r.post('/register', async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password || password.length < 8) return res.status(400).json({ error: 'Name, email and 8+ character password required' });
  const [u] = await q('insert into users(name,email,hash) values($1,$2,$3) on conflict do nothing returning id', [name, email.toLowerCase(), bcrypt.hashSync(password, 10)]);
  u ? res.json(u) : res.status(409).json({ error: 'Email already used' });
});
r.post('/login', async (req, res) => {
  const [u] = await q('select * from users where email=$1', [String(req.body.email).toLowerCase()]);
  if (!u || u.suspended || !bcrypt.compareSync(String(req.body.password), u.hash)) return res.status(401).json({ error: 'Wrong email or password' });
  res.json({ token: jwt.sign({ id: u.id }, process.env.JWT_SECRET, { expiresIn: '1d' }), role: u.role });
});
r.get('/profile', auth(), (req, res) => res.json(req.user));
r.put('/profile', auth(), async (req, res) => { await q('update users set name=$2, phone=$3 where id=$1', [req.user.id, req.body.name, req.body.phone]); res.json({}); });
r.post('/reports', auth('citizen'), async (req, res) => {
  const { category_id, description, lat, lng } = req.body;
  if (!category_id || !Number.isFinite(lat) || !Number.isFinite(lng)) return res.status(400).json({ error: 'Category and location required' });
  const [dup] = await q(`select id from reports where category_id=$1 and status not in ('RESOLVED','REJECTED','REMOVED')
    and abs(lat-$2)<0.00045 and abs(lng-$3)<0.00050`, [category_id, lat, lng]);
  if (dup && !req.body.force) return res.status(409).json({ error: `Similar report #${dup.id} exists nearby`, duplicate: dup.id });
  const [n] = await q('insert into reports(user_id,category_id,description,lat,lng) values($1,$2,$3,$4,$5) returning id', [req.user.id, category_id, description, lat, lng]);
  await setStatus(n.id, 'SUBMITTED'); res.json(n);
});
r.get('/reports/mine', auth('citizen'), async (req, res) => res.json(await q('select * from reports where user_id=$1 order by id desc', [req.user.id])));
r.get('/reports/:id/history', auth(), async (req, res) => res.json(await q('select status,at from history where report_id=$1 order by at', [req.params.id])));
module.exports = r;
