const express = require('express'), { init } = require('./db');
if (!process.env.DATABASE_URL || !process.env.JWT_SECRET) throw new Error('Set DATABASE_URL and JWT_SECRET');
const app = express();
let ready;
app.use(express.json(), express.static('public'));
app.use('/api', async (req, res, next) => {
  try { await (ready ||= init().catch(() => init())); next(); }
  catch (e) { ready = null; next(e); }
});
app.use('/api', require('./services/member1'));
app.use('/api', require('./services/member2'));
app.use('/api', require('./services/member3'));
app.use('/api', require('./services/member4'));
app.use((e, req, res, next) => { console.error(e); res.status(400).json({ error: 'Request failed' }); });
app.get('/', (req, res) => res.redirect('/index.html'));
app.listen(process.env.PORT || 3000, () => console.log('CityFix running'));