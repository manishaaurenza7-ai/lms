const ADMIN = [
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/leads', label: 'Leads' },
  { href: '/students', label: 'Students' },
  { href: '/enrollments', label: 'Enrollments' },
  { href: '/payments', label: 'Payments' },
  { href: '/programs', label: 'Programs' },
  { href: '/universities', label: 'Universities' },
  { href: '/courses', label: 'Courses' },
  { href: '/lessons', label: 'Lessons' },
  { href: '/internships', label: 'Internships' },
  { href: '/applications', label: 'Applications' },
  { href: '/tasks', label: 'Tasks' },
  { href: '/users', label: 'Users' },
];

const COUNSELOR = [
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/leads', label: 'Leads' },
  { href: '/students', label: 'Students' },
  { href: '/enrollments', label: 'Enrollments' },
  { href: '/payments', label: 'Payments' },
  { href: '/programs', label: 'Programs' },
  { href: '/internships', label: 'Internships' },
  { href: '/applications', label: 'Applications' },
  { href: '/tasks', label: 'Tasks' },
];

const FACULTY = [
  { href: '/courses', label: 'Courses' },
  { href: '/lessons', label: 'Lessons' },
  { href: '/programs', label: 'Programs' },
  { href: '/students', label: 'Students' },
];

const STUDENT = [{ href: '/portal', label: 'My learning' }];

export function navFor(role) {
  switch (role) {
    case 'admin':
      return ADMIN;
    case 'counselor':
      return COUNSELOR;
    case 'faculty':
      return FACULTY;
    default:
      return STUDENT;
  }
}

export function homeFor(role) {
  if (role === 'student') return '/portal';
  if (role === 'faculty') return '/courses';
  return '/dashboard';
}
