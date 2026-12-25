const { Pool } = require('pg'), bcrypt = require('bcryptjs');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const q = async (s, p) => (await pool.query(s, p)).rows;
async function init() {
  await q(`
  create table if not exists users(id serial primary key, name text, email text unique, hash text, phone text,
    role text default 'citizen', suspended boolean default false);
  create table if not exists departments(id serial primary key, name text unique);
  create table if not exists categories(id serial primary key, name text unique, department_id int references departments);
  create table if not exists reports(id serial primary key, user_id int references users, category_id int references categories,
    description text, lat float8, lng float8, status text default 'SUBMITTED', priority text, created timestamptz default now());
  create table if not exists history(id serial, report_id int references reports, status text, at timestamptz default now());
  create table if not exists workorders(id serial primary key, report_id int references reports, technician_id int references users,
    status text default 'ASSIGNED', note text);
  create table if not exists supports(report_id int references reports, user_id int references users, primary key(report_id,user_id));
  create table if not exists ratings(report_id int references reports primary key, stars int check(stars between 1 and 5), comment text);
  create table if not exists notifications(id serial, user_id int, message text, at timestamptz default now());
  create table if not exists flags(id serial primary key, report_id int references reports, reason text, resolved boolean default false);
  insert into departments(name) values('Roads'),('Lighting'),('Sanitation') on conflict do nothing;
  insert into categories(name,department_id) select c, d.id from (values('Pothole','Roads'),('Streetlight','Lighting'),('Garbage','Sanitation')) v(c,n)
    join departments d on d.name=v.n on conflict do nothing;`);
  const pw = process.env.SEED_PASSWORD;
  if (pw) for (const role of ['admin','dispatcher','technician'])
    await q('insert into users(name,email,hash,role) values($1,$2,$3,$1) on conflict do nothing',
      [role, role + '@cityfix.test', bcrypt.hashSync(pw, 10)]);
}
// one place for status changes: report, history and notification
async function setStatus(id, status) {
  const [r] = await q('update reports set status=$2 where id=$1 returning user_id', [id, status]);
  await q('insert into history(report_id,status) values($1,$2)', [id, status]);
  await q('insert into notifications(user_id,message) values($1,$2)', [r.user_id, `Report #${id} is now ${status}`]);
}
module.exports = { q, init, setStatus };

pool.on('error', e => console.error(e.message));
