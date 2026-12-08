// Single source of truth for every table the CRM manages.
// The API (lib/crud.js) and the UI (components/*) are both driven by this file,
// so adding a field or a new module is a config change, not new plumbing.
//
// Column types: text, textarea, email, phone, url, number, date, select, ref,
// boolean, password. Only columns listed here can ever be read or written.

export const PROGRAM_CATEGORIES = ['UG', 'PG', 'BTech', 'MBA', 'Certification'];
export const LEAD_INTERESTS = [...PROGRAM_CATEGORIES, 'Internship'];
export const LEAD_STATUSES = ['new', 'contacted', 'qualified', 'application', 'admitted', 'lost'];
export const LEAD_SOURCES = ['Website', 'Referral', 'Social media', 'Walk-in', 'Campaign', 'Webinar', 'Other'];

const ADMIN = ['admin'];
const STAFF = ['admin', 'counselor'];
const ACADEMIC = ['admin', 'faculty'];
const ALL_STAFF = ['admin', 'counselor', 'faculty'];

export const RESOURCES = {
  universities: {
    table: 'universities',
    label: 'Universities',
    singular: 'University',
    labelCol: 'name',
    roles: { read: STAFF, write: ADMIN, delete: ADMIN },
    search: ['t.name', 't.city'],
    filters: ['status'],
    list: ['name', 'city', 'country', 'contact_email', 'status'],
    order: 't.name',
    columns: {
      name: { type: 'text', label: 'University name', required: true },
      city: { type: 'text', label: 'City' },
      country: { type: 'text', label: 'Country' },
      website: { type: 'url', label: 'Website' },
      contact_email: { type: 'email', label: 'Contact email' },
      contact_phone: { type: 'phone', label: 'Contact phone' },
      status: { type: 'select', label: 'Status', options: ['active', 'inactive'], default: 'active' },
    },
  },

  programs: {
    table: 'programs',
    label: 'Programs',
    singular: 'Program',
    labelCol: 'name',
    roles: { read: ALL_STAFF, write: ADMIN, delete: ADMIN },
    search: ['t.name', 't.code'],
    filters: ['category', 'status', 'mode', 'university_id'],
    list: ['name', 'university_id', 'category', 'duration_months', 'fee', 'seats', 'status'],
    order: 't.name',
    columns: {
      university_id: { type: 'ref', label: 'University', resource: 'universities' },
      name: { type: 'text', label: 'Program name', required: true },
      code: { type: 'text', label: 'Code' },
      category: { type: 'select', label: 'Category', options: ['UG', 'PG', 'BTech', 'MBA', 'Certification'], required: true },
      duration_months: { type: 'number', label: 'Duration (months)', int: true, min: 0 },
      fee: { type: 'number', label: 'Fee', money: true, min: 0 },
      seats: { type: 'number', label: 'Seats', int: true, min: 0 },
      mode: { type: 'select', label: 'Mode', options: ['online', 'offline', 'hybrid'], default: 'online' },
      status: { type: 'select', label: 'Status', options: ['active', 'inactive'], default: 'active' },
      description: { type: 'textarea', label: 'Description' },
    },
  },

  leads: {
    table: 'leads',
    label: 'Leads',
    singular: 'Lead',
    labelCol: 'full_name',
    roles: { read: STAFF, write: STAFF, delete: ADMIN },
    scope: { counselor: 'assigned_to' }, // counselors see their own + unassigned leads
    autoAssign: 'assigned_to',
    touch: true,
    detail: '/leads',
    search: ['t.full_name', 't.email', 't.phone', 't.city'],
    filters: ['status', 'source', 'interested_category', 'assigned_to', 'program_id'],
    list: ['full_name', 'phone', 'interested_category', 'status', 'assigned_to', 'created_at'],
    order: 't.created_at desc, t.id desc',
    columns: {
      full_name: { type: 'text', label: 'Full name', required: true },
      email: { type: 'email', label: 'Email' },
      phone: { type: 'phone', label: 'Phone' },
      city: { type: 'text', label: 'City' },
      source: { type: 'select', label: 'Source', options: LEAD_SOURCES },
      interested_category: { type: 'select', label: 'Interested in', options: LEAD_INTERESTS },
      program_id: { type: 'ref', label: 'Program of interest', resource: 'programs' },
      status: { type: 'select', label: 'Status', options: LEAD_STATUSES, default: 'new' },
      score: { type: 'number', label: 'Score (0-100)', int: true, min: 0 },
      assigned_to: { type: 'ref', label: 'Assigned to', resource: 'users' },
      notes: { type: 'textarea', label: 'Notes' },
    },
  },

  students: {
    table: 'students',
    label: 'Students',
    singular: 'Student',
    labelCol: 'full_name',
    roles: { read: ALL_STAFF, write: STAFF, delete: ADMIN },
    detail: '/students',
    afterCreate: "update students set enrollment_no = 'STU' || lpad(id::text, 6, '0') where id = $1 and enrollment_no is null",
    search: ['t.full_name', 't.email', 't.phone', 't.enrollment_no'],
    filters: ['status', 'gender'],
    list: ['full_name', 'enrollment_no', 'email', 'phone', 'city', 'status'],
    order: 't.created_at desc, t.id desc',
    columns: {
      full_name: { type: 'text', label: 'Full name', required: true },
      enrollment_no: { type: 'text', label: 'Enrollment no.', readOnly: true },
      email: { type: 'email', label: 'Email' },
      phone: { type: 'phone', label: 'Phone' },
      dob: { type: 'date', label: 'Date of birth' },
      gender: { type: 'select', label: 'Gender', options: ['Female', 'Male', 'Other'] },
      city: { type: 'text', label: 'City' },
      state: { type: 'text', label: 'State' },
      education: { type: 'text', label: 'Highest education' },
      status: { type: 'select', label: 'Status', options: ['active', 'alumni', 'dropped', 'suspended'], default: 'active' },
    },
  },

  enrollments: {
    table: 'enrollments',
    label: 'Enrollments',
    singular: 'Enrollment',
    roles: { read: STAFF, write: STAFF, delete: ADMIN },
    search: [
      't.batch',
      '(select full_name from students s where s.id = t.student_id)',
      '(select name from programs p where p.id = t.program_id)',
    ],
    filters: ['status', 'student_id', 'program_id'],
    list: ['student_id', 'program_id', 'batch', 'status', 'start_date', 'fee_total'],
    order: 't.created_at desc, t.id desc',
    columns: {
      student_id: { type: 'ref', label: 'Student', resource: 'students', required: true },
      program_id: { type: 'ref', label: 'Program', resource: 'programs', required: true },
      batch: { type: 'text', label: 'Batch' },
      status: { type: 'select', label: 'Status', options: ['enrolled', 'completed', 'dropped', 'deferred'], default: 'enrolled' },
      start_date: { type: 'date', label: 'Start date' },
      fee_total: { type: 'number', label: 'Total fee', money: true, min: 0 },
    },
  },

  payments: {
    table: 'payments',
    label: 'Payments',
    singular: 'Payment',
    roles: { read: STAFF, write: ADMIN, delete: ADMIN },
    search: ['t.reference', '(select full_name from students s where s.id = t.student_id)'],
    filters: ['status', 'method', 'student_id'],
    list: ['student_id', 'amount', 'method', 'status', 'paid_on', 'reference'],
    order: 't.created_at desc, t.id desc',
    columns: {
      student_id: { type: 'ref', label: 'Student', resource: 'students', required: true },
      amount: { type: 'number', label: 'Amount', money: true, required: true, min: 0 },
      method: { type: 'select', label: 'Method', options: ['UPI', 'Card', 'Net banking', 'Bank transfer', 'Cash', 'Cheque'] },
      status: { type: 'select', label: 'Status', options: ['paid', 'pending', 'failed', 'refunded'], default: 'pending' },
      reference: { type: 'text', label: 'Reference / txn id' },
      paid_on: { type: 'date', label: 'Paid on' },
      note: { type: 'textarea', label: 'Note' },
    },
  },

  courses: {
    table: 'courses',
    label: 'Courses',
    singular: 'Course',
    labelCol: 'title',
    roles: { read: ALL_STAFF, write: ACADEMIC, delete: ADMIN },
    search: ['t.title'],
    filters: ['status', 'program_id'],
    list: ['title', 'program_id', 'status'],
    order: 't.created_at desc, t.id desc',
    columns: {
      program_id: { type: 'ref', label: 'Program', resource: 'programs' },
      title: { type: 'text', label: 'Course title', required: true },
      description: { type: 'textarea', label: 'Description' },
      status: { type: 'select', label: 'Status', options: ['draft', 'published', 'archived'], default: 'draft' },
    },
  },

  lessons: {
    table: 'lessons',
    label: 'Lessons',
    singular: 'Lesson',
    labelCol: 'title',
    roles: { read: ALL_STAFF, write: ACADEMIC, delete: ADMIN },
    search: ['t.title', '(select title from courses c where c.id = t.course_id)'],
    filters: ['content_type', 'course_id'],
    list: ['course_id', 'position', 'title', 'content_type', 'duration_min'],
    order: 't.course_id, t.position, t.id',
    columns: {
      course_id: { type: 'ref', label: 'Course', resource: 'courses', required: true },
      title: { type: 'text', label: 'Lesson title', required: true },
      content_type: { type: 'select', label: 'Type', options: ['video', 'reading', 'quiz', 'assignment'], default: 'video' },
      content_url: { type: 'url', label: 'Content link (https://...)' },
      body: { type: 'textarea', label: 'Lesson text / instructions' },
      position: { type: 'number', label: 'Order', int: true, min: 0, default: 1 },
      duration_min: { type: 'number', label: 'Duration (min)', int: true, min: 0 },
    },
  },

  internships: {
    table: 'internships',
    label: 'Internships',
    singular: 'Internship',
    labelCol: 'title',
    roles: { read: STAFF, write: STAFF, delete: ADMIN },
    search: ['t.title', 't.company', 't.location', 't.skills'],
    filters: ['status', 'mode'],
    list: ['title', 'company', 'location', 'mode', 'stipend', 'deadline', 'status'],
    order: 't.created_at desc, t.id desc',
    columns: {
      title: { type: 'text', label: 'Role / title', required: true },
      company: { type: 'text', label: 'Company', required: true },
      location: { type: 'text', label: 'Location' },
      mode: { type: 'select', label: 'Mode', options: ['onsite', 'remote', 'hybrid'], default: 'onsite' },
      stipend: { type: 'number', label: 'Stipend / month', money: true, min: 0 },
      duration_weeks: { type: 'number', label: 'Duration (weeks)', int: true, min: 0 },
      openings: { type: 'number', label: 'Openings', int: true, min: 0 },
      deadline: { type: 'date', label: 'Apply by' },
      status: { type: 'select', label: 'Status', options: ['open', 'closed', 'draft'], default: 'open' },
      skills: { type: 'text', label: 'Skills' },
      description: { type: 'textarea', label: 'Description' },
    },
  },

  applications: {
    table: 'internship_applications',
    label: 'Internship applications',
    singular: 'Application',
    roles: { read: STAFF, write: STAFF, delete: ADMIN },
    search: [
      '(select full_name from students s where s.id = t.student_id)',
      '(select title from internships i where i.id = t.internship_id)',
      '(select company from internships i where i.id = t.internship_id)',
    ],
    filters: ['status', 'student_id', 'internship_id'],
    list: ['student_id', 'internship_id', 'status', 'created_at'],
    order: 't.created_at desc, t.id desc',
    columns: {
      internship_id: { type: 'ref', label: 'Internship', resource: 'internships', required: true },
      student_id: { type: 'ref', label: 'Student', resource: 'students', required: true },
      status: {
        type: 'select',
        label: 'Status',
        options: ['applied', 'shortlisted', 'interview', 'offered', 'joined', 'rejected', 'completed'],
        default: 'applied',
      },
      cover_note: { type: 'textarea', label: 'Cover note' },
    },
  },

  tasks: {
    table: 'tasks',
    label: 'Tasks',
    singular: 'Task',
    labelCol: 'title',
    roles: { read: STAFF, write: STAFF, delete: ADMIN },
    scope: { counselor: 'assigned_to' },
    autoAssign: 'assigned_to',
    search: ['t.title'],
    filters: ['status', 'assigned_to'],
    list: ['title', 'due_date', 'status', 'assigned_to'],
    order: "t.status desc, t.due_date nulls last, t.id",
    columns: {
      title: { type: 'text', label: 'Task', required: true },
      due_date: { type: 'date', label: 'Due date' },
      status: { type: 'select', label: 'Status', options: ['open', 'done'], default: 'open' },
      assigned_to: { type: 'ref', label: 'Assigned to', resource: 'users' },
      notes: { type: 'textarea', label: 'Notes' },
    },
  },

  activities: {
    table: 'activities',
    label: 'Activity',
    singular: 'Activity',
    roles: { read: STAFF, write: STAFF, delete: ADMIN },
    autoUser: 'user_id',
    search: ['t.body'],
    filters: ['entity', 'entity_id', 'kind'],
    list: ['kind', 'body', 'user_id', 'created_at'],
    order: 't.created_at desc, t.id desc',
    columns: {
      entity: { type: 'select', label: 'Entity', options: ['lead', 'student'], required: true },
      entity_id: { type: 'number', label: 'Entity id', int: true, required: true, min: 1 },
      kind: { type: 'select', label: 'Type', options: ['note', 'call', 'email', 'meeting'], default: 'note' },
      body: { type: 'textarea', label: 'Details', required: true },
      user_id: { type: 'ref', label: 'By', resource: 'users', readOnly: true },
    },
  },

  users: {
    table: 'users',
    label: 'Users',
    singular: 'User',
    labelCol: 'name',
    roles: { read: ADMIN, write: ADMIN, delete: ADMIN },
    search: ['t.name', 't.email'],
    filters: ['role', 'active'],
    list: ['name', 'email', 'role', 'active'],
    order: 't.created_at desc, t.id desc',
    columns: {
      name: { type: 'text', label: 'Name', required: true },
      email: { type: 'email', label: 'Email', required: true },
      role: { type: 'select', label: 'Role', options: ['admin', 'counselor', 'faculty', 'student'], required: true },
      active: { type: 'boolean', label: 'Active', default: true },
      student_id: { type: 'ref', label: 'Linked student (for student role)', resource: 'students' },
      password: { type: 'password', label: 'Password (min 10 characters)', required: true },
    },
  },
};

export function can(resource, action, user) {
  return !!(resource.roles[action] && resource.roles[action].includes(user.role));
}

// Column definition for display, including the built-in created_at column.
export function colDef(resource, name) {
  if (resource.columns[name]) return resource.columns[name];
  if (name === 'created_at') return { type: 'datetime', label: 'Created' };
  return { type: 'text', label: name };
}
