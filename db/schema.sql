-- EduCRM schema (PostgreSQL / Neon). Safe to re-run: every statement is idempotent.
-- Statements are separated by a semicolon at the end of a line. Do not put
-- semicolons inside string literals or function bodies.

create extension if not exists pg_trgm;

create table if not exists universities (
  id serial primary key,
  name text not null,
  city text,
  country text,
  website text,
  contact_email text,
  contact_phone text,
  status text not null default 'active' check (status in ('active','inactive')),
  created_at timestamptz not null default now()
);

create table if not exists programs (
  id serial primary key,
  university_id integer references universities(id) on delete set null,
  name text not null,
  code text,
  category text not null check (category in ('UG','PG','BTech','MBA','Certification')),
  duration_months integer,
  fee numeric(12,2),
  seats integer,
  mode text not null default 'online' check (mode in ('online','offline','hybrid')),
  status text not null default 'active' check (status in ('active','inactive')),
  description text,
  created_at timestamptz not null default now()
);

create table if not exists students (
  id serial primary key,
  full_name text not null,
  email text unique,
  phone text,
  dob date,
  gender text check (gender in ('Female','Male','Other')),
  city text,
  state text,
  education text,
  enrollment_no text unique,
  status text not null default 'active' check (status in ('active','alumni','dropped','suspended')),
  lead_id integer,
  created_at timestamptz not null default now()
);

create table if not exists users (
  id serial primary key,
  name text not null,
  email text not null unique,
  password_hash text not null,
  role text not null check (role in ('admin','counselor','faculty','student')),
  student_id integer references students(id) on delete set null,
  active boolean not null default true,
  must_change boolean not null default false,
  last_login timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists leads (
  id serial primary key,
  full_name text not null,
  email text unique,
  phone text,
  city text,
  source text,
  interested_category text,
  program_id integer references programs(id) on delete set null,
  status text not null default 'new' check (status in ('new','contacted','qualified','application','admitted','lost')),
  score integer,
  assigned_to integer references users(id) on delete set null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists enrollments (
  id serial primary key,
  student_id integer not null references students(id) on delete cascade,
  program_id integer not null references programs(id) on delete restrict,
  batch text,
  status text not null default 'enrolled' check (status in ('enrolled','completed','dropped','deferred')),
  start_date date,
  fee_total numeric(12,2),
  created_at timestamptz not null default now(),
  unique (student_id, program_id)
);

create table if not exists payments (
  id serial primary key,
  student_id integer not null references students(id) on delete cascade,
  amount numeric(12,2) not null check (amount >= 0),
  method text,
  status text not null default 'pending' check (status in ('paid','pending','failed','refunded')),
  reference text,
  paid_on date,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists courses (
  id serial primary key,
  program_id integer references programs(id) on delete set null,
  title text not null,
  description text,
  status text not null default 'draft' check (status in ('draft','published','archived')),
  created_at timestamptz not null default now()
);

create table if not exists lessons (
  id serial primary key,
  course_id integer not null references courses(id) on delete cascade,
  title text not null,
  content_type text not null default 'video' check (content_type in ('video','reading','quiz','assignment')),
  content_url text,
  body text,
  position integer not null default 1,
  duration_min integer,
  created_at timestamptz not null default now()
);

create table if not exists progress (
  student_id integer not null references students(id) on delete cascade,
  lesson_id integer not null references lessons(id) on delete cascade,
  completed_at timestamptz not null default now(),
  primary key (student_id, lesson_id)
);

create table if not exists internships (
  id serial primary key,
  title text not null,
  company text not null,
  location text,
  mode text not null default 'onsite' check (mode in ('onsite','remote','hybrid')),
  stipend numeric(12,2),
  duration_weeks integer,
  openings integer,
  deadline date,
  status text not null default 'open' check (status in ('open','closed','draft')),
  skills text,
  description text,
  created_at timestamptz not null default now()
);

create table if not exists internship_applications (
  id serial primary key,
  internship_id integer not null references internships(id) on delete cascade,
  student_id integer not null references students(id) on delete cascade,
  status text not null default 'applied' check (status in ('applied','shortlisted','interview','offered','joined','rejected','completed')),
  cover_note text,
  created_at timestamptz not null default now(),
  unique (internship_id, student_id)
);

create table if not exists activities (
  id serial primary key,
  entity text not null check (entity in ('lead','student')),
  entity_id integer not null,
  user_id integer references users(id) on delete set null,
  kind text not null default 'note' check (kind in ('note','call','email','meeting')),
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists tasks (
  id serial primary key,
  title text not null,
  due_date date,
  status text not null default 'open' check (status in ('open','done')),
  assigned_to integer references users(id) on delete set null,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists audit_log (
  id bigserial primary key,
  user_id integer,
  action text not null,
  resource text not null,
  resource_id integer,
  created_at timestamptz not null default now()
);

create table if not exists login_attempts (
  key text primary key,
  count integer not null default 0,
  window_start timestamptz not null default now()
);

-- Indexes for the lists, filters and searches the app uses
create index if not exists leads_status_idx on leads (status);
create index if not exists leads_assigned_idx on leads (assigned_to);
create index if not exists leads_created_idx on leads (created_at desc);
create index if not exists leads_name_trgm on leads using gin (full_name gin_trgm_ops);
create index if not exists leads_email_trgm on leads using gin (email gin_trgm_ops);
create index if not exists leads_phone_trgm on leads using gin (phone gin_trgm_ops);
create index if not exists students_name_trgm on students using gin (full_name gin_trgm_ops);
create index if not exists students_email_trgm on students using gin (email gin_trgm_ops);
create index if not exists students_created_idx on students (created_at desc);
create index if not exists enrollments_student_idx on enrollments (student_id);
create index if not exists enrollments_program_idx on enrollments (program_id);
create index if not exists payments_student_idx on payments (student_id);
create index if not exists payments_status_idx on payments (status);
create index if not exists lessons_course_idx on lessons (course_id, position);
create index if not exists courses_program_idx on courses (program_id);
create index if not exists applications_student_idx on internship_applications (student_id);
create index if not exists applications_internship_idx on internship_applications (internship_id);
create index if not exists activities_entity_idx on activities (entity, entity_id, created_at desc);
create index if not exists users_student_idx on users (student_id);
create index if not exists audit_created_idx on audit_log (created_at desc);
