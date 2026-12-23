const jwt = require('jsonwebtoken'), { q } = require('./db');
module.exports = (...roles) => async (req, res, next) => {
  let id;
  try { id = jwt.verify((req.headers.authorization || '').slice(7), process.env.JWT_SECRET).id; }
  catch { return res.status(401).json({ error: 'Please log in' }); }
  const [u] = await q('select id,name,email,phone,role,suspended from users where id=$1', [id]);
  if (!u || u.suspended || (roles.length && !roles.includes(u.role))) return res.status(403).json({ error: 'Not allowed' });
  req.user = u; next();
};
