/**
 * The frame of every page after login: sidebar menu, the signed-in person and a "Log out"
 * button. "(app)" is a Next.js route group: it adds this layout without adding "/app" to URLs.
 *
 * The menu only shows pages the user's role allows (the `permission` of each item).
 */
import { AppShell, Button, UserBadge, type NavItem } from '@eduplatform/ui';
import {
  Award,
  BarChart3,
  BellRing,
  CalendarCheck,
  ArrowUpRight,
  BookOpen,
  Building,
  Building2,
  CalendarDays,
  CalendarOff,
  ClipboardCheck,
  ClipboardList,
  FileSpreadsheet,
  FileText,
  Fingerprint,
  GraduationCap,
  History,
  KeyRound,
  Layers,
  LayoutDashboard,
  Landmark,
  LogOut,
  Network,
  PieChart,
  Settings,
  ShieldCheck,
  Star,
  Upload,
  UserCheck,
  UserPlus,
  Users,
  TrendingUp,
} from 'lucide-react';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { PageLoading } from '../../components/page-loading';
import { can, getMe } from '../../lib/me';
import { getReports } from '../../lib/reports';
import type { Reports } from '../../lib/types';

/** Every menu item, and the permission needed to see it (none = everyone). */
const MENU: (NavItem & { permission?: string })[] = [
  { href: '/', label: 'Dashboard', icon: <LayoutDashboard /> },
  {
    href: '/organization',
    label: 'Organization',
    icon: <Building2 />,
    permission: 'platform.organization.view',
  },
  {
    href: '/branches',
    label: 'Branches',
    icon: <Building />,
    permission: 'platform.branch.view',
  },
  { href: '/users', label: 'Users', icon: <Users />, permission: 'access.user.view' },
  { href: '/roles', label: 'Roles', icon: <ShieldCheck />, permission: 'access.role.view' },
  { href: '/audit', label: 'Audit log', icon: <History />, permission: 'audit.log.view' },
];

/** The Students menu: only when the organization has the Students module (and the permission). */
const STUDENTS_MENU: (NavItem & { permission: string })[] = [
  {
    href: '/students',
    label: 'Students',
    icon: <GraduationCap />,
    permission: 'students.student.view',
  },
  {
    href: '/students/new',
    label: 'Add student',
    icon: <UserPlus />,
    permission: 'students.student.create',
  },
  {
    href: '/students/top-rankers',
    label: 'Top rankers',
    icon: <Star />,
    permission: 'students.student.view',
  },
  {
    href: '/students/promote',
    label: 'Promote',
    icon: <ArrowUpRight />,
    permission: 'students.enrolment.promote',
  },
  {
    href: '/students/import',
    label: 'Import students',
    icon: <Upload />,
    permission: 'students.student.import',
  },
  {
    href: '/students/imports',
    label: 'Import history',
    icon: <History />,
    permission: 'students.student.import',
  },
  {
    href: '/students/settings',
    label: 'Student settings',
    icon: <Settings />,
    permission: 'students.settings.update',
  },
];

/**
 * The Attendance menu: only when the organization has the Attendance module. An item shows when
 * the user has any one of its permissions.
 */
const ATTENDANCE_MENU: (NavItem & { permission: string[] })[] = [
  {
    href: '/attendance',
    label: 'Attendance',
    icon: <ClipboardCheck />,
    permission: ['attendance.record.view'],
  },
  {
    href: '/attendance/me',
    label: 'My attendance',
    icon: <UserCheck />,
    permission: ['attendance.staff.self'],
  },
  {
    href: '/attendance/staff',
    label: 'Staff attendance',
    icon: <Users />,
    permission: ['attendance.staff.view'],
  },
  {
    href: '/attendance/leave',
    label: 'Leave requests',
    icon: <CalendarCheck />,
    permission: ['attendance.leave.view', 'attendance.leave.approve'],
  },
  {
    href: '/attendance/report',
    label: 'Reports',
    icon: <BarChart3 />,
    permission: ['attendance.report.view'],
  },
  {
    href: '/attendance/import',
    label: 'Import attendance',
    icon: <Upload />,
    permission: ['attendance.record.import'],
  },
  {
    href: '/attendance/devices',
    label: 'Devices',
    icon: <Fingerprint />,
    permission: ['attendance.device.view'],
  },
  {
    href: '/attendance/device-logs',
    label: 'Device logs',
    icon: <ClipboardList />,
    permission: ['attendance.device.view'],
  },
  {
    href: '/attendance/alerts',
    label: 'Alerts',
    icon: <BellRing />,
    permission: ['attendance.alert.view'],
  },
  {
    href: '/attendance/settings',
    label: 'Attendance settings',
    icon: <Settings />,
    permission: ['attendance.policy.update', 'attendance.calendar.update'],
  },
];

/** The Evaluation menu: only when the organization has the Evaluation module (ADR-0035). */
const EVALUATION_MENU: (NavItem & { permission: string; report?: keyof Reports })[] = [
  {
    href: '/evaluation',
    label: 'Exams',
    icon: <FileSpreadsheet />,
    permission: 'evaluation.exam.view',
  },
  {
    href: '/evaluation/public-exams',
    label: 'Public exams',
    icon: <Landmark />,
    permission: 'evaluation.marks.view',
  },
  {
    href: '/evaluation/progress-reports',
    label: 'Progress reports',
    icon: <TrendingUp />,
    permission: 'evaluation.marks.view',
    report: 'progressReport', // not for every type of organization
  },
  {
    href: '/evaluation/exam-types',
    label: 'Exam types',
    icon: <ClipboardList />,
    permission: 'evaluation.settings.update',
  },
  {
    href: '/evaluation/overview',
    label: 'Exam overview',
    icon: <PieChart />,
    permission: 'evaluation.marks.view',
  },
  {
    href: '/evaluation/grading',
    label: 'Grades',
    icon: <Award />,
    permission: 'evaluation.settings.update',
  },
  {
    href: '/evaluation/report-cards',
    label: 'Report cards',
    icon: <FileText />,
    permission: 'evaluation.settings.update',
  },
];

/** The Academic menu: only when the organization has the Academic module (and the permission). */
const ACADEMIC_MENU: (NavItem & { permission: string })[] = [
  {
    href: '/academic/years',
    label: 'Academic years',
    icon: <CalendarDays />,
    permission: 'academic.year.view',
  },
  {
    href: '/academic/structure',
    label: 'Structure',
    icon: <Network />,
    permission: 'academic.structure.view',
  },
  {
    href: '/academic/sections',
    label: 'Sections',
    icon: <Layers />,
    permission: 'academic.structure.view',
  },
  {
    href: '/academic/subjects',
    label: 'Subjects',
    icon: <BookOpen />,
    permission: 'academic.subject.view',
  },
  {
    href: '/academic/calendar',
    label: 'Calendar',
    icon: <CalendarOff />,
    permission: 'academic.calendar.view',
  },
];

export default async function AppLayout({ children }: { children: ReactNode }) {
  const me = await getMe();
  // A temporary password is changed first (ADR-0028).
  if (me.mustChangePassword) redirect('/change-password');
  // Parents and students have their own pages (app/portal).
  if (me.kind !== 'staff') redirect('/portal');
  const reports = await getReports();
  const items = MENU.filter((item) => !item.permission || can(me, item.permission));
  const students = me.enabledModules.includes('students')
    ? STUDENTS_MENU.filter((item) => can(me, item.permission))
    : [];
  const attendance = me.enabledModules.includes('attendance')
    ? ATTENDANCE_MENU.filter((item) => item.permission.some((p) => can(me, p)))
    : [];
  const evaluation = me.enabledModules.includes('evaluation')
    ? EVALUATION_MENU.filter(
        (item) => can(me, item.permission) && (!item.report || reports[item.report]),
      )
    : [];
  const academic = me.enabledModules.includes('academic')
    ? ACADEMIC_MENU.filter((item) => can(me, item.permission))
    : [];

  return (
    <AppShell
      brand={{ name: 'EduPlatform', subtitle: me.roleNames.join(', ') }}
      sections={[
        { items },
        ...(students.length > 0 ? [{ title: 'Students', items: students }] : []),
        ...(attendance.length > 0 ? [{ title: 'Attendance', items: attendance }] : []),
        ...(evaluation.length > 0 ? [{ title: 'Evaluation', items: evaluation }] : []),
        ...(academic.length > 0 ? [{ title: 'Academic', items: academic }] : []),
        {
          title: 'Account',
          items: [{ href: '/account', label: 'Change password', icon: <KeyRound /> }],
        },
      ]}
      headerEnd={
        <>
          <UserBadge name={me.name} detail={me.email} />
          <form action="/logout" method="post">
            <Button type="submit" variant="ghost" size="sm" title="Log out">
              <LogOut />
              <span className="hidden sm:inline">Log out</span>
            </Button>
          </form>
        </>
      }
    >
      <PageLoading>{children}</PageLoading>
    </AppShell>
  );
}
