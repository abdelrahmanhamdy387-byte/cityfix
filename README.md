# CityFix
CSE251 project, Alamein International University.

Team: Mahmoud Khamies (member1.js), Youssef Emad (member2.js), Mohamed Tarek (member3.js), Abdelrahman Hamdy (member4.js).

## Run
Needs Node 20+ and a PostgreSQL database.

    npm install
    DATABASE_URL="postgres://..." JWT_SECRET="long-random-text" SEED_PASSWORD="your-password" npm start

Open http://localhost:3000. Staff logins: admin@cityfix.test, dispatcher@cityfix.test, technician@cityfix.test (password = SEED_PASSWORD).

## Deploy (Render + Neon)
Create a Neon database, then a Render web service from this repo. Build: `npm install`. Start: `npm start`. Add the three variables above.
