// Triage, Workorder, Department, Category
const r = require('express').Router(), { q, setStatus } = require('../db'), auth = require('../auth');
const staff = auth('dispatcher'), admin = auth('admin');
r.get('/triage', staff, async (req, res) => res.json(await q("select * from reports where status in ('SUBMITTED','APPROVED') order by id")));
r.post('/triage/:id', staff, async (req, res) => {
  const [x] = await q("update reports set priority=$2 where id=$1 and status='SUBMITTED' returning id", [req.params.id, req.body.priority]);
  if (!x) return res.status(409).json({ error: 'Already triaged' });
  await setStatus(x.id, req.body.approve ? 'APPROVED' : 'REJECTED'); res.json({});
});
r.get('/technicians', staff, async (req, res) => res.json(await q("select id,name from users where role='technician' and not suspended")));
r.post('/workorders', staff, async (req, res) => {
  const { report_id, technician_id } = req.body;
  const [ok] = await q("select 1 from reports r, users u where r.id=$1 and r.status='APPROVED' and u.id=$2 and u.role='technician'", [report_id, technician_id]);
  if (!ok) return res.status(400).json({ error: 'Approve the report and pick a technician' });
  await q('insert into workorders(report_id,technician_id) values($1,$2)', [report_id, technician_id]);
  await setStatus(report_id, 'ASSIGNED'); res.json({});
});
r.get('/categories', auth(), async (req, res) => res.json(await q('select * from categories order by id')));
r.get('/departments', auth(), async (req, res) => res.json(await q('select * from departments order by id')));
r.post('/departments', admin, async (req, res) => { await q('insert into departments(name) values($1) on conflict do nothing', [req.body.name]); res.json({}); });
r.post('/categories', admin, async (req, res) => { await q('insert into categories(name,department_id) values($1,$2) on conflict do nothing', [req.body.name, req.body.department_id]); res.json({}); });
module.exports = r;
