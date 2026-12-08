// Loads demo data so you can try the app (and load-test it) right away.
//   npm run seed                      -> 7000 leads, 300 students, programs, internships, courses
//   npm run seed -- --leads 20000     -> custom number of leads
// Refuses to run on a database that already has universities, unless --force is passed.
import { neon } from '@neondatabase/serverless';

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is missing (.env.local).');
  process.exit(1);
}
const sql = neon(process.env.DATABASE_URL);
const q = (text, params = []) => sql.query(text, params);

const arg = (name, fallback) => {
  const i = process.argv.indexOf('--' + name);
  return i > -1 ? process.argv[i + 1] : fallback;
};
const LEADS = Math.max(0, Number(arg('leads', 7000)));
const STUDENTS = Math.max(0, Number(arg('students', 300)));
const force = process.argv.includes('--force');

// Deterministic pseudo-random numbers so re-runs look the same.
let seed = 42;
const rnd = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));

const FIRST = ['Aarav', 'Vivaan', 'Aditya', 'Sai', 'Arjun', 'Ishaan', 'Krishna', 'Rohan', 'Ananya', 'Diya', 'Meera', 'Priya', 'Kavya', 'Sneha', 'Lakshmi', 'Divya', 'Harsha', 'Pooja', 'Nikhil', 'Swathi', 'Tarun', 'Bhavya', 'Charan', 'Deepika'];
const LAST = ['Reddy', 'Sharma', 'Naidu', 'Rao', 'Kumar', 'Patel', 'Iyer', 'Varma', 'Singh', 'Gupta', 'Chowdary', 'Raju', 'Menon', 'Das', 'Nair', 'Joshi'];
const CITIES = ['Vijayawada', 'Hyderabad', 'Visakhapatnam', 'Guntur', 'Chennai', 'Bengaluru', 'Pune', 'Mumbai', 'Delhi', 'Kolkata', 'Tirupati', 'Rajahmundry'];
const SOURCES = ['Website', 'Referral', 'Social media', 'Walk-in', 'Campaign', 'Webinar', 'Other'];
const INTERESTS = ['UG', 'PG', 'BTech', 'MBA', 'Certification', 'Internship'];
const STATUSES = ['new', 'new', 'new', 'contacted', 'contacted', 'qualified', 'application', 'lost'];

const name = () => `${pick(FIRST)} ${pick(LAST)}`;
const phone = () => '9' + String(int(100000000, 999999999));

const existing = await q('select count(*)::int as n from universities');
if (existing[0].n > 0 && !force) {
  console.error('Database already has data. Re-run with --force to add demo data anyway.');
  process.exit(1);
}

console.log('Creating universities, programs, courses, internships...');
const unis = [];
for (const [n, city] of [
  ['Northbridge University', 'Hyderabad'],
  ['Silverline Institute of Technology', 'Bengaluru'],
  ['Crestwood Business School', 'Pune'],
  ['Everest Open University', 'Delhi'],
  ['Lakeview College of Arts and Science', 'Vijayawada'],
]) {
  const rows = await q(
    "insert into universities (name, city, country, website, contact_email) values ($1, $2, 'India', 'https://example.edu', $3) returning id",
    [n, city, `admissions@${n.split(' ')[0].toLowerCase()}.example`]
  );
  unis.push(rows[0].id);
}

const programDefs = [
  ['B.A. Economics', 'UG', 36, 90000, 0],
  ['B.Com (Honours)', 'UG', 36, 85000, 0],
  ['B.Sc Data Science', 'UG', 36, 120000, 4],
  ['M.A. Public Policy', 'PG', 24, 110000, 1],
  ['M.Sc Computer Science', 'PG', 24, 140000, 1],
  ['B.Tech Computer Science', 'BTech', 48, 320000, 1],
  ['B.Tech Electronics and Communication', 'BTech', 48, 300000, 1],
  ['B.Tech Mechanical Engineering', 'BTech', 48, 290000, 1],
  ['MBA General Management', 'MBA', 24, 450000, 2],
  ['MBA Business Analytics', 'MBA', 24, 480000, 2],
  ['Executive MBA (Weekend)', 'MBA', 18, 650000, 2],
  ['Certified Data Analyst', 'Certification', 6, 35000, 3],
  ['Cloud Practitioner Certification', 'Certification', 3, 25000, 3],
  ['Digital Marketing Professional', 'Certification', 4, 28000, 3],
  ['Cybersecurity Fundamentals', 'Certification', 4, 32000, 3],
];
const programs = [];
for (const [pname, category, months, fee, ui] of programDefs) {
  const rows = await q(
    `insert into programs (university_id, name, code, category, duration_months, fee, seats, mode, description)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9) returning id, fee`,
    [unis[ui], pname, pname.replace(/[^A-Za-z]/g, '').slice(0, 6).toUpperCase() + int(10, 99), category, months, fee, int(30, 240), pick(['online', 'hybrid', 'offline']), `${pname} offered by our partner university.`]
  );
  programs.push({ id: rows[0].id, fee: Number(rows[0].fee), category });
}

const lessonTypes = ['video', 'video', 'reading', 'quiz', 'assignment'];
for (const p of programs) {
  const c = await q("insert into courses (program_id, title, description, status) values ($1, $2, $3, 'published') returning id", [
    p.id,
    `Foundations: ${programDefs[programs.indexOf(p)][0]}`,
    'Core concepts, weekly practice and assessments.',
  ]);
  const cid = c[0].id;
  const vals = [];
  const params = [];
  for (let i = 1; i <= 6; i++) {
    params.push(cid, `Module ${i}`, pick(lessonTypes), `Study the material for module ${i} and complete the exercises.`, i, int(10, 60));
    const b = (i - 1) * 6;
    vals.push(`($${b + 1}, $${b + 2}, $${b + 3}, $${b + 4}, $${b + 5}, $${b + 6})`);
  }
  await q(`insert into lessons (course_id, title, content_type, body, position, duration_min) values ${vals.join(', ')}`, params);
}

const companies = ['Finlytics', 'GreenGrid Energy', 'Brightpath Labs', 'Orbit Retail', 'MedCore Health', 'Quanta Systems'];
const roles = ['Data Analyst Intern', 'Marketing Intern', 'Software Engineering Intern', 'Operations Intern', 'HR Intern', 'Product Design Intern'];
const internIds = [];
for (let i = 0; i < roles.length; i++) {
  const rows = await q(
    `insert into internships (title, company, location, mode, stipend, duration_weeks, openings, deadline, status, skills, description)
     values ($1, $2, $3, $4, $5, $6, $7, current_date + $8::int, 'open', $9, $10) returning id`,
    [roles[i], companies[i], pick(CITIES), pick(['onsite', 'remote', 'hybrid']), int(5, 25) * 1000, pick([8, 12, 16, 24]), int(2, 10), int(10, 90), 'Communication, Excel, teamwork', 'Work with a mentor on live projects and present your results at the end.']
  );
  internIds.push(rows[0].id);
}

if (STUDENTS > 0) {
  console.log(`Creating ${STUDENTS} students with enrollments and payments...`);
  const names = [], emails = [], phones = [], cities = [];
  for (let i = 0; i < STUDENTS; i++) {
    const n = name();
    names.push(n);
    emails.push(`${n.toLowerCase().replace(/\s+/g, '.')}.s${i}@example.com`);
    phones.push(phone());
    cities.push(pick(CITIES));
  }
  const s = await q(
    `insert into students (full_name, email, phone, city)
     select * from unnest($1::text[], $2::text[], $3::text[], $4::text[]) returning id`,
    [names, emails, phones, cities]
  );
  const studentIds = s.map((x) => x.id);
  await q("update students set enrollment_no = 'STU' || lpad(id::text, 6, '0') where enrollment_no is null");

  const eS = [], eP = [], eB = [], eF = [];
  const pS = [], pA = [], pM = [], pSt = [];
  for (const sid of studentIds) {
    const prog = pick(programs);
    eS.push(sid); eP.push(prog.id); eB.push(`${pick(['2025', '2026'])}-${pick(['A', 'B', 'C'])}`); eF.push(prog.fee);
    const parts = int(1, 2);
    for (let k = 0; k < parts; k++) {
      pS.push(sid);
      pA.push(Math.round(prog.fee / (parts + 1)));
      pM.push(pick(['UPI', 'Card', 'Net banking', 'Bank transfer']));
      pSt.push(pick(['paid', 'paid', 'paid', 'pending']));
    }
  }
  await q(
    `insert into enrollments (student_id, program_id, batch, fee_total)
     select * from unnest($1::int[], $2::int[], $3::text[], $4::numeric[]) on conflict do nothing`,
    [eS, eP, eB, eF]
  );
  await q(
    `insert into payments (student_id, amount, method, status, paid_on)
     select s, a, m, st, case when st = 'paid' then current_date - (random() * 150)::int else null end
     from unnest($1::int[], $2::numeric[], $3::text[], $4::text[]) as t(s, a, m, st)`,
    [pS, pA, pM, pSt]
  );

  const aI = [], aS = [];
  for (const sid of studentIds.slice(0, 60)) {
    aI.push(pick(internIds)); aS.push(sid);
  }
  await q(
    `insert into internship_applications (internship_id, student_id, status)
     select i, s, (array['applied','shortlisted','interview','offered'])[1 + (random() * 3)::int]
     from unnest($1::int[], $2::int[]) as t(i, s) on conflict do nothing`,
    [aI, aS]
  );
}

if (LEADS > 0) {
  console.log(`Creating ${LEADS.toLocaleString()} leads...`);
  const CHUNK = 1000;
  let made = 0;
  for (let start = 0; start < LEADS; start += CHUNK) {
    const n = Math.min(CHUNK, LEADS - start);
    const names = [], emails = [], phones = [], cities = [], sources = [], interests = [], statuses = [], scores = [];
    for (let i = 0; i < n; i++) {
      const full = name();
      names.push(full);
      emails.push(`${full.toLowerCase().replace(/\s+/g, '.')}.l${start + i}@example.com`);
      phones.push(phone());
      cities.push(pick(CITIES));
      sources.push(pick(SOURCES));
      interests.push(pick(INTERESTS));
      statuses.push(pick(STATUSES));
      scores.push(int(10, 95));
    }
    await q(
      `insert into leads (full_name, email, phone, city, source, interested_category, status, score, created_at)
       select a, b, c, d, e, f, g, h, now() - (random() * interval '180 days')
       from unnest($1::text[], $2::text[], $3::text[], $4::text[], $5::text[], $6::text[], $7::text[], $8::int[])
         as t(a, b, c, d, e, f, g, h)
       on conflict (email) do nothing`,
      [names, emails, phones, cities, sources, interests, statuses, scores]
    );
    made += n;
    process.stdout.write(`\r  ${made.toLocaleString()} / ${LEADS.toLocaleString()}`);
  }
  process.stdout.write('\n');
}

console.log('Demo data loaded.');
