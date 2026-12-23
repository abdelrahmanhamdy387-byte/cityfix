const express = require('express'), { init } = require('./db');
if (!process.env.DATABASE_URL || !process.env.JWT_SECRET) throw new Error('Set DATABASE_URL and JWT_SECRET');
const app = express();
app.use(express.json(), express.static('public'));
for (const n of [1,2,3,4]) app.use('/api', require('./services/member' + n));
app.use((e, req, res, next) => { console.error(e); res.status(400).json({ error: 'Request failed' }); });
init().then(() => app.listen(process.env.PORT || 3000, () => console.log('CityFix running')));
