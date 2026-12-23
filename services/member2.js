// Map, Engagement, Notification, Feedback
const r = require('express').Router(), { q } = require('../db'), auth = require('../auth');
r.get('/map', auth(), async (req, res) => res.json(await q(`select r.id,r.lat,r.lng,r.status,r.description,c.name category,
  (select count(*) from supports s where s.report_id=r.id) supports from reports r join categories c on c.id=r.category_id where status<>'REMOVED'`)));
r.post('/reports/:id/support', auth('citizen'), async (req, res) => { await q('insert into supports values($1,$2) on conflict do nothing', [req.params.id, req.user.id]); res.json({}); });
r.get('/notifications', auth(), async (req, res) => res.json(await q('select message,at from notifications where user_id=$1 order by at desc limit 20', [req.user.id])));
r.post('/reports/:id/rating', auth('citizen'), async (req, res) => {
  const [ok] = await q("select 1 from reports where id=$1 and user_id=$2 and status='RESOLVED'", [req.params.id, req.user.id]);
  if (!ok) return res.status(400).json({ error: 'Only your resolved reports can be rated' });
  await q('insert into ratings values($1,$2,$3) on conflict(report_id) do update set stars=$2, comment=$3', [req.params.id, req.body.stars, req.body.comment]); res.json({});
});
module.exports = r;
