/**
 * The shapes of the API's answers used by the web app.
 * See all of them in Swagger: http://localhost:3000/api/docs
 */
export type { FormState, PermissionResource, ResetPasswordResult } from '@eduplatform/ui';

/**
 * GET /auth/me: who is logged in, their roles, their permissions (everything any of their
 * roles allows) and their organization's modules.
 */
export interface Me {
  type: 'super_admin' | 'user';
  id: string;
  name: string;
  email: string;
  organizationId: string | null;
  /** "staff" uses the web app; "parent" / "student" use the portal (app/portal). */
  kind: 'staff' | 'parent' | 'student' | null;
  /** Portal logins: the students they may see. */
  studentIds: string[];
  roleNames: string[];
  /** Everything the user may do somewhere; `grants` says where. */
  permissions: string[];
  grants: Grant[];
  /** A temporary password that must be changed first (ADR-0028): see /change-password. */
  mustChangePassword: boolean;
  /** Has the Organization admin role for the whole organization. */
  isOrganizationAdmin: boolean;
  enabledModules: string[];
}

/** One role of the user and where it applies (no branch = the whole organization). */
export interface Grant {
  roleName: string;
  permissions: string[];
  branchId: string | null;
}

/** A place in the organization (ADR-0030): {} = the whole organization, or one branch. */
export interface Place {
  branchId?: string | null;
}

export interface Dashboard {
  /** Active ones; closed ones are counted separately (ADR-0026). */
  branches: number;
  inactiveBranches: number;
  users: number;
  activeUsers: number;
  roles: number;
  /** With the Students module: current students and those who left (outgoing). */
  students: { current: number; outgoing: number } | null;
}

/** What kind of institution the organization is: decides its academic structure (ADR-0030). */
export type OrganizationType = 'SCHOOL' | 'INTERMEDIATE' | 'DEGREE' | 'ENGINEERING';
export type AdmissionNumbering = 'AUTOMATIC' | 'MANUAL';

export interface OwnOrganization {
  id: string;
  name: string;
  slug: string;
  code: string;
  type: OrganizationType;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  status: 'ACTIVE' | 'SUSPENDED';
  /** The structure's level names, top to bottom, e.g. ["Year", "Group", "Stream", "Section"]. */
  levelNames: string[];
  /** Which level (1 = top) is the year of study (promotion moves students from one to the next). */
  yearLevel: number;
  weeklyOffDays: number[];
  timeZone: string;
  admissionNumbering: AdmissionNumbering;
  admissionNoPattern: string | null;
  modules: { key: string; name: string }[];
}

/**
 * GET /organization/settings: what screens need to work, for every staff user (no contact
 * details, no modules). Use it instead of /organization outside the Organization page.
 */
export type OrganizationSettings = Pick<
  OwnOrganization,
  | 'id'
  | 'name'
  | 'code'
  | 'type'
  | 'levelNames'
  | 'yearLevel'
  | 'weeklyOffDays'
  | 'timeZone'
  | 'admissionNumbering'
  | 'admissionNoPattern'
>;

/** INACTIVE = closed: records stay readable, nothing new happens there (ADR-0026). */
export type PlaceStatus = 'ACTIVE' | 'INACTIVE';

/** A location of the organization (ADR-0030). Added and closed by EduPlatform only. */
export interface Branch {
  id: string;
  name: string;
  code: string;
  status: PlaceStatus;
  /** GET /branches: its current students. */
  students?: number;
}

export type UserStatus = 'ACTIVE' | 'INACTIVE';

export interface User {
  id: string;
  name: string;
  email: string;
  status: UserStatus;
  lastLoginAt: string | null;
  createdAt: string;
  /** Each role with its place: no branch = the whole organization. */
  roles: RoleAssignment[];
}

export interface RoleAssignment {
  id: string;
  role: { id: string; name: string };
  branch: { id: string; name: string } | null;
}

export interface Role {
  id: string;
  name: string;
  description: string | null;
  permissions: string[];
  /** true = every organization has it, kept up to date by EduPlatform unless customized. */
  predefined: boolean;
  /** false = can't be given from the Users page (Parent, Student). */
  assignable: boolean;
  /** Its permissions can be changed (all but Organization admin, Parent, Student). */
  editable: boolean;
  /** A predefined role whose permissions this organization changed (ADR-0029). */
  customized: boolean;
  /** EduPlatform's current permissions for a predefined role; null for own roles. */
  defaultPermissions: string[] | null;
  _count: { users: number };
}

export interface AuditLog {
  id: string;
  actorType: string;
  actorId: string | null;
  actorName: string | null;
  branchId: string | null;
  action: string;
  entity: string;
  entityId: string | null;
  details: Record<string, unknown> | null;
  createdAt: string;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

// --- Academic module -----------------------------------------------------------------------------

export type AcademicYearStatus = 'PLANNED' | 'ACTIVE' | 'CLOSED';

export interface AcademicYear {
  id: string;
  name: string;
  startsOn: string;
  endsOn: string;
  status: AcademicYearStatus;
}

/** A class of the academic structure: a year, group, stream, course ... or a section. */
export interface ClassItem {
  id: string;
  parentId: string | null;
  /** Only for sections: their branch. */
  branchId: string | null;
  level: number;
  name: string;
  code: string;
  sortOrder: number;
  isActive: boolean;
  builtIn: boolean;
  longTerm: boolean;
  /**
   * Degree / Engineering: the hidden "whole course" level of a course without specializations
   * (ADR-0033); left out of names ("B.Com › 1st Year").
   */
  placeholder: boolean;
  /** Year-level classes: where students go at promotion; null = they complete. */
  nextClassId: string | null;
}

/** GET /academic-structure: everything above sections, for the whole organization. */
export interface Structure {
  type: OrganizationType;
  levels: string[];
  yearLevel: number;
  sectionLevel: number;
  classes: ClassItem[];
  /** School: the classes to tick; Intermediate: the groups to switch on. */
  builtIn: { code: string; name: string; enabled: boolean }[];
  /** Intermediate: the groups each branch runs, { branchId: ["MPC", "BIPC"] } (ADR-0032). */
  branchGroups: Record<string, string[]>;
  /** How many sections (in every branch) are under each class. */
  sectionCounts: Record<string, number>;
}

/** A section with its place in the structure, e.g. path "Junior (1st Year) › MPC › JEE Mains". */
export interface Section extends ClassItem {
  path: string;
}

/** GET /branches/:id/sections */
export interface BranchSections {
  branch: { id: string; name: string; status: PlaceStatus };
  sections: Section[];
}

export interface Subject {
  id: string;
  name: string;
  code: string;
  isActive: boolean;
}

export interface SubjectListItem extends Subject {
  _count: { classes: number };
}

/** GET /classes/:id/subjects */
export interface ClassSubjects {
  class: { id: string; name: string; code: string; branchId: string | null };
  /** The classes above this one, top first. */
  path: { id: string; name: string }[];
  own: Subject[];
  inherited: { subject: Subject; from: { id: string; name: string } }[];
  /** The organization's subjects in use, to choose from. */
  available: Subject[];
}

export interface Holiday {
  id: string;
  branchId: string | null;
  branch: { id: string; name: string } | null;
  name: string;
  startsOn: string;
  endsOn: string;
}

/** GET /calendar */
export interface Calendar {
  weeklyOffDays: number[];
  holidays: Holiday[];
}

// --- Students module -----------------------------------------------------------------------------

export type Gender = 'MALE' | 'FEMALE' | 'OTHER' | 'UNDISCLOSED';
/** ACTIVE = current; the others are OUTGOING (ADR-0030). */
export type StudentStatus = 'ACTIVE' | 'TRANSFERRED' | 'DISCONTINUED' | 'COMPLETED';
export type GuardianRelation = 'FATHER' | 'MOTHER' | 'GUARDIAN' | 'OTHER';
export type EnrolmentStatus = 'ACTIVE' | 'MOVED' | 'PROMOTED' | 'COMPLETED' | 'LEFT';
export type ReservationCategory =
  'OC' | 'BC_A' | 'BC_B' | 'BC_C' | 'BC_D' | 'BC_E' | 'SC' | 'ST' | 'EWS' | 'OTHER';
export type Residence = 'DAY_SCHOLAR' | 'HOSTELLER';
export type PreviousBoard = 'SSC' | 'CBSE' | 'ICSE' | 'INTERMEDIATE' | 'IB' | 'OTHER';
export type LearnerLevel = 'EXPERT' | 'MEDIUM' | 'SLOW';

export interface StudentListItem {
  id: string;
  admissionNo: string;
  fullName: string;
  surname: string | null;
  gender: Gender;
  phone: string | null;
  status: StudentStatus;
  topRanker: boolean;
  learnerLevel: LearnerLevel | null;
  branch: { id: string; name: string };
  /** The latest placement, as text. */
  placement: {
    academicYear: { id: string; name: string };
    section: string;
    rollNo: string | null;
    status: EnrolmentStatus;
  } | null;
}

export interface Guardian {
  id: string;
  fullName: string;
  phone: string | null;
  email: string | null;
  occupation: string | null;
}

/** A placement period (ADR-0030): one section of one branch, from enrolledOn until endedOn. */
export interface Enrolment {
  id: string;
  classId: string;
  rollNo: string | null;
  status: EnrolmentStatus;
  enrolledOn: string;
  endedOn: string | null;
  reason: string | null;
  academicYear: { id: string; name: string; status: AcademicYearStatus };
  branch: { id: string; name: string };
  /** "Junior (1st Year) › MPC › JEE Mains › JEE-A" */
  section: string;
  path: { id: string; name: string; level: number }[];
}

export interface StatusChange {
  id: string;
  fromStatus: StudentStatus | null;
  toStatus: StudentStatus;
  effectiveOn: string;
  reason: string | null;
  destination: string | null;
  changedAt: string;
}

export interface StudentProfile {
  id: string;
  branchId: string;
  branch: { id: string; name: string; status: PlaceStatus };
  admissionNo: string;
  admissionDate: string;
  fullName: string;
  surname: string | null;
  dateOfBirth: string;
  gender: Gender;
  bloodGroup: string | null;
  phone: string | null;
  alternatePhone: string | null;
  email: string | null;
  address: string | null;
  permanentAddress: string | null;
  area: string | null;
  /** SENSITIVE: masked (XXXX-XXXX-1234) when sensitiveVisible is false. */
  aadhaar: string | null;
  /** SENSITIVE: null when sensitiveVisible is false. */
  category: ReservationCategory | null;
  subCaste: string | null;
  medicalCondition: string | null;
  /** Whether this user may see the sensitive details ("students.sensitive.view"). */
  sensitiveVisible: boolean;
  residence: Residence | null;
  busFacility: boolean;
  pickupPoint: string | null;
  previousInstitution: string | null;
  previousBoard: PreviousBoard | null;
  hallTicketNo: string | null;
  /** Decimals arrive as text, e.g. "91.5". */
  previousPercentage: string | null;
  previousGrade: string | null;
  admissionTestNo: string | null;
  admissionTestMarks: string | null;
  remarks: string | null;
  topRanker: boolean;
  learnerLevel: LearnerLevel | null;
  /** The import that admitted the student, and the row in its sheet. */
  importedFrom: { id: string; code: string; row: number | null } | null;
  status: StudentStatus;
  guardians: {
    id: string;
    relation: GuardianRelation;
    isPrimary: boolean;
    guardian: Guardian & { login: PortalLogin | null };
  }[];
  /** The student's own portal login. */
  login: PortalLogin | null;
  /** Newest first. */
  enrolments: Enrolment[];
  statusChanges: StatusChange[];
}

/** A row left out of an import, and why (ADR-0031). */
export interface ExcludedRow {
  row: number;
  admissionNo: string | null;
  fullName: string | null;
  reasons: string[];
  /** The row as written in the sheet (sensitive values hidden without the permission). */
  values: Record<string, string>;
}

/** POST /students/import */
export interface ImportResult {
  dryRun: boolean;
  total: number;
  importable: number;
  excludedCount: number;
  imported: number;
  excluded: ExcludedRow[];
  run: { id: string; code: string } | null;
}

/** GET /students/imports: an import record. */
export interface ImportRun {
  id: string;
  code: string;
  number: number;
  fileName: string | null;
  totalRows: number;
  importedCount: number;
  excludedCount: number;
  branchId: string;
  branchName: string | null;
  academicYearName: string | null;
  section: string;
  importedByName: string | null;
  createdAt: string;
}

/** GET /students/imports/:id */
export interface ImportRunDetail extends ImportRun {
  excludedRows: ExcludedRow[];
  students: {
    id: string;
    admissionNo: string;
    fullName: string;
    importRow: number | null;
    status: StudentStatus;
    /** Optional details still empty, e.g. ["phone", "parent / guardian"]. */
    missing: string[];
  }[];
}

/** GET /promotions/preview */
export interface PromotionPreview {
  branch: { id: string; name: string };
  fromYear: { id: string; name: string };
  toYear: { id: string; name: string };
  rows: {
    from: { id: string; label: string };
    suggestion: { kind: 'section'; sectionId: string } | { kind: 'complete' } | { kind: 'choose' };
    /** Where a matching section would go in the next year ("Add section"); null if none. */
    nextPlace: { id: string; label: string } | null;
    /** The "from" section's own name and code (a matching section gets the same code). */
    section: { name: string; code: string };
    /** The section's year-level class, and the one after it (to group the targets). */
    yearClassId: string | null;
    nextYearClassId: string | null;
    students: { id: string; fullName: string; admissionNo: string; rollNo: string | null }[];
    alreadyPlaced: number;
  }[];
  sections: { id: string; label: string; yearClassId: string | null; yearLabel: string }[];
}

/** GET /promotions?branchId= : promotions applied at a branch, newest first. */
export interface PromotionRun {
  id: string;
  fromYear: string;
  toYear: string;
  promoted: number;
  completed: number;
  students: number;
  createdAt: string;
  undoneAt: string | null;
}

// --- Attendance module (backend ADR-0021, ADR-0039) ---------------------------------------------

export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'LATE' | 'HALF_DAY' | 'ON_LEAVE' | 'HOLIDAY';
export type AttendanceSlotType = 'CLASS' | 'LIBRARY' | 'LAB' | 'BREAK' | 'LUNCH' | 'OTHER';
export type AttendanceCounts = Record<AttendanceStatus, number>;
/** Where a mark came from: a person, a file, a device, approved leave. */
export type AttendanceSource = 'MANUAL' | 'IMPORT' | 'BIOMETRIC' | 'LEAVE';
export type MarkingMode = 'DAILY' | 'PERIOD';
export type MergeRule = 'MANUAL_WINS' | 'BIOMETRIC_WINS';
export type AlertChannel = 'APP' | 'SMS' | 'EMAIL';
export type LeaveStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
export type AttendancePerson = 'STUDENT' | 'STAFF';
export type PunchState = 'PROCESSED' | 'UNMAPPED' | 'IGNORED';

/** A period of the day at a branch that marks per period. */
export interface AttendancePeriod {
  id: string;
  number: number;
  name: string;
  startsAt: string;
  endsAt: string;
  slotType?: AttendanceSlotType;
  trackBiometric?: boolean;
  graceMinutes?: number;
}

/** GET /attendance/roster */
export interface Roster {
  date: string;
  today: string;
  /** 0 = the whole day. */
  period: number;
  markingMode: MarkingMode;
  periods: AttendancePeriod[];
  lockDays: number;
  /** Older than the lock period: only someone who may unlock can change it (with a reason). */
  locked: boolean;
  section: { id: string; name: string; label: string; branchId: string };
  academicYear: { id: string; name: string } | null;
  workingDay: boolean;
  reason: string | null;
  marked: boolean;
  lastMarkedBy: { name: string; at: string } | null;
  /** Why the day can't be marked, or null. */
  blocked: string | null;
  students: {
    studentId: string;
    fullName: string;
    admissionNo: string;
    rollNo: string | null;
    status: AttendanceStatus | null;
    remark: string | null;
    source: AttendanceSource | null;
    inTime: string | null;
    corrected: boolean;
    onLeave: boolean;
    /** Already marked that day in the section they moved from (saving moves it here). */
    markedIn: string | null;
  }[];
}

/** GET /attendance/history: every version of one student's mark on one day. */
export interface AttendanceHistory {
  student: { id: string; fullName: string; admissionNo: string };
  date: string;
  period: number;
  versions: {
    id: string;
    status: AttendanceStatus;
    remark: string | null;
    source: AttendanceSource;
    section: string;
    current: boolean;
    reason: string | null;
    inTime: string | null;
    outTime: string | null;
    by: string;
    at: string;
  }[];
}

/** GET /attendance/daily-summary */
export interface DailySummary {
  date: string;
  today: string;
  branch: { id: string; name: string };
  markingMode: MarkingMode;
  /** How many periods the branch has (period mode). */
  periods: number;
  academicYear: { id: string; name: string } | null;
  workingDay: boolean;
  reason: string | null;
  sections: {
    section: { id: string; name: string };
    students: number;
    marked: boolean;
    periodsMarked?: number;
    counts: AttendanceCounts;
  }[];
}

/** GET /attendance/section-report */
export interface SectionReport {
  section: { id: string; name: string };
  from: string;
  to: string;
  workingDays: number;
  markedDays: number;
  unmarkedDays: number;
  students: {
    studentId: string;
    fullName: string;
    admissionNo: string;
    rollNo: string | null;
    counts: AttendanceCounts;
    percentage: number | null;
  }[];
}

/** GET /attendance/reports/:kind (format json): one table, also downloadable. */
export interface ReportTable {
  title: string;
  subtitle: string;
  columns: { key: string; label: string }[];
  rows: Record<string, string | number | null>[];
  /** Every row, on all pages together. */
  total: number;
}

/** GET /students/:id/attendance */
export interface StudentAttendance {
  from: string;
  to: string;
  counts: AttendanceCounts;
  percentage: number | null;
  days: {
    date: string;
    status: AttendanceStatus;
    remark: string | null;
    source: AttendanceSource;
    corrected: boolean;
    correctionReason: string | null;
  }[];
}

/** The rules of attendance. In `own`, null = "use the organization's value" (for a branch). */
export interface AttendanceRules {
  markingMode: MarkingMode | null;
  weeklyOffDays: number[] | null;
  lockDays: number | null;
  threshold: number | null;
  alertChannels: AlertChannel[] | null;
  mergeRule: MergeRule | null;
  duplicateWindowMinutes?: number | null;
  allowBiometricOnHoliday?: boolean | null;
}

/** GET /attendance/settings?branchId= */
export interface AttendanceSettings {
  branchId: string | null;
  today: string;
  own: AttendanceRules;
  effective: {
    markingMode: MarkingMode;
    weeklyOffDays: number[];
    lockDays: number;
    threshold: number;
    alertChannels: AlertChannel[];
    mergeRule: MergeRule;
    timeZone: string;
    duplicateWindowMinutes?: number;
    allowBiometricOnHoliday?: boolean;
  };
}

/** GET /attendance/calendar */
export interface AttendanceCalendar {
  days: { date: string; working: boolean; reason: string | null }[];
  exceptions: {
    id: string;
    date: string;
    working: boolean;
    allowBiometric?: boolean;
    note: string;
  }[];
}

/** GET /attendance/shifts */
export interface AttendanceShift {
  id: string;
  branchId: string;
  name: string;
  appliesTo: AttendancePerson;
  startsAt: string;
  endsAt: string;
  graceMinutes: number;
  halfDayAfterMinutes: number;
  earlyLeaveMinutes: number;
  minFullDayMinutes: number;
  isDefault: boolean;
  classIds: string[];
  userIds: string[];
}

/** GET /attendance/staff/me */
export interface MyStaffAttendance {
  today: string;
  branches: { id: string; name: string }[];
  record: {
    branchId: string;
    status: AttendanceStatus;
    checkIn: string | null;
    checkOut: string | null;
    remark: string | null;
    source: AttendanceSource;
  } | null;
}

/** GET /attendance/staff?branchId=&date= */
export interface StaffDay {
  date: string;
  today: string;
  branch: { id: string; name: string };
  workingDay: boolean;
  reason: string | null;
  locked: boolean;
  staff: {
    userId: string;
    name: string;
    roles: string[];
    status: AttendanceStatus | null;
    /** "09:05", in the organization's time zone. */
    checkIn: string | null;
    checkOut: string | null;
    remark: string | null;
    source: AttendanceSource | null;
    corrected: boolean;
  }[];
}

/** GET /attendance/leave-requests */
export interface LeaveRequest {
  id: string;
  branchId: string;
  person: AttendancePerson;
  studentId: string | null;
  userId: string | null;
  personName: string;
  fromDate: string;
  toDate: string;
  halfDay: boolean;
  reason: string;
  status: LeaveStatus;
  requestedByName: string;
  decidedByName: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
  createdAt: string;
  canDecide?: boolean;
  canCancel?: boolean;
}

/** POST /attendance/imports: with dryRun, a check (nothing saved); without, the saved run. */
export type AttendanceImportResult =
  | {
      dryRun: true;
      total: number;
      valid: number;
      excluded: AttendanceImportProblem[];
      preview: {
        row: number;
        student: string;
        date: string;
        period: number;
        status: AttendanceStatus;
      }[];
    }
  | {
      dryRun: false;
      id: string;
      code: string;
      total: number;
      saved: number;
      excluded: AttendanceImportProblem[];
    };

export interface AttendanceImportProblem {
  row: number;
  admissionNo: string;
  date: string;
  problem: string;
}

/** GET /attendance/imports */
export interface AttendanceImportRun {
  id: string;
  code: string;
  branchId: string;
  fileName: string;
  rowsTotal: number;
  rowsSaved: number;
  excludedCount: number;
  createdByName: string;
  createdAt: string;
}

/** GET /attendance/imports/:id */
export interface AttendanceImportDetail extends Omit<AttendanceImportRun, 'excludedCount'> {
  excluded: AttendanceImportProblem[];
}

/** GET /attendance/devices */
export interface AttendanceDevice {
  id: string;
  branchId: string;
  name: string;
  serialNo: string;
  kind: 'FINGERPRINT' | 'FACE';
  syncMode?: 'PUSH' | 'PULL';
  protocol: 'JSON' | 'ICLOCK' | 'SOAP_XML' | 'JSON_REST';
  pullUrl?: string | null;
  apiUsername?: string | null;
  hasApiPassword?: boolean;
  autoMapByAdmissionNo?: boolean;
  isActive: boolean;
  lastSeenAt: string | null;
  online: boolean;
  lastPoll?: {
    ok: boolean;
    httpStatus: number;
    durationMs: number;
    message: string | null;
    punchCount: number;
    polledAt: string;
  } | null;
}

/** GET /attendance/device-users */
export interface DeviceUser {
  id: string;
  branchId: string;
  deviceUserId: string;
  person: AttendancePerson;
  studentId: string | null;
  userId: string | null;
  personName: string;
}

/** GET /attendance/punches */
export interface Punch {
  id: string;
  deviceId: string;
  deviceName: string;
  deviceUserId: string;
  punchedAt: string;
  receivedAt: string;
  state: PunchState;
  note: string | null;
}

/** GET /attendance/alerts */
export interface AttendanceAlert {
  id: string;
  branchId: string;
  studentId: string;
  studentName: string;
  month: string;
  percentage: number;
  threshold: number;
  channel: AlertChannel;
  /** Masked, e.g. 98******10. */
  recipient: string | null;
  message: string;
  status: 'SENT' | 'LOGGED' | 'FAILED';
  createdAt: string;
}

/** One branch's students today (dashboard). */
export interface BranchToday {
  branchId: string;
  name: string;
  workingDay: boolean;
  reason: string | null;
  students: number;
  sections: number;
  sectionsMarked: number;
  counts: AttendanceCounts;
  percentage: number | null;
}

/** GET /attendance/dashboard: each widget is null when the user may not see it. */
export type AttendanceDashboard =
  | { enabled: false }
  | {
      enabled: true;
      today: string;
      threshold: number;
      students: {
        branches: BranchToday[];
        total: Omit<BranchToday, 'branchId' | 'name' | 'workingDay' | 'reason'>;
      } | null;
      trend: { date: string; percentage: number | null }[] | null;
      staff:
        | {
            branchId: string;
            name: string;
            staff: number;
            counts: AttendanceCounts;
            notMarked: number;
          }[]
        | null;
      me: {
        status: AttendanceStatus | null;
        checkIn: string | null;
        checkOut: string | null;
      } | null;
      pendingLeave: number | null;
      defaulters: number | null;
      devices: { total: number; online: number; unmappedPunches: number } | null;
    };

// --- Parent and student portal -------------------------------------------------------------------

export interface PortalLogin {
  id: string;
  email: string;
  status: UserStatus;
}

/** What a parent or student sees of a student. */
export interface PortalStudent {
  id: string;
  fullName: string;
  surname: string | null;
  admissionNo: string;
  dateOfBirth: string;
  status: StudentStatus;
  organization: { name: string; timeZone: string };
  branch: { name: string };
  placement: { academicYear: string; section: string; rollNo: string | null } | null;
  guardians?: {
    relation: GuardianRelation;
    isPrimary: boolean;
    guardian: { fullName: string; phone: string | null };
  }[];
}

/** GET /portal/me */
export interface PortalMe {
  name: string;
  kind: 'parent' | 'student';
  attendance: boolean;
  /** The Evaluation module is on: results of locked exams (ADR-0037). */
  results?: boolean;
  students: PortalStudent[];
}

/** GET /portal/students/:id/attendance */
export interface PortalAttendance {
  from: string;
  to: string;
  counts: AttendanceCounts;
  percentage: number | null;
  days: {
    date: string;
    status: AttendanceStatus;
    remark: string | null;
    inTime?: string | null;
    source?: AttendanceSource;
  }[];
  /** The student's leave requests (ADR-0039). */
  leave?: LeaveRequest[];
  /** Low-attendance alerts shown in the app. */
  alerts?: {
    month: string;
    percentage: number;
    threshold: number;
    message: string;
    createdAt: string;
  }[];
}

// --- Student documents ---------------------------------------------------------------------------

export interface DocumentType {
  id: string;
  name: string;
  isRequired: boolean;
  visibleInPortal: boolean;
  isActive: boolean;
  _count: { documents: number };
}

export interface StudentDocument {
  id: string;
  status: 'UPLOADED' | 'VERIFIED' | 'REJECTED';
  note: string | null;
  uploadedByName: string;
  verifiedByName: string | null;
  verifiedAt: string | null;
  createdAt: string;
  documentType: { id: string; name: string; visibleInPortal: boolean };
  file: { id: string; originalName: string; mimeType: string; sizeBytes: number };
}

/** GET /students/:id/documents */
export interface StudentDocuments {
  documents: StudentDocument[];
  /** Required types without an (accepted) document yet. */
  missing: { id: string; name: string }[];
}

// --- Evaluation (backend ADR-0035) ---------------------------------------------------------------

export interface ExamType {
  id: string;
  name: string;
  code: string;
  description: string | null;
  isActive: boolean;
  sortOrder: number;
  examCount: number;
  /** Marks may go below zero, e.g. JEE (backend ADR-0041). New exams copy it. */
  negativeMarks: boolean;
  /** The pattern: the subjects a new exam of this type starts with (ADR-0041). */
  subjects: {
    subjectId: string;
    code: string;
    name: string;
    maxMarks: number;
    /** null = no pass mark: marks and ranks only. */
    passMarks: number | null;
  }[];
}

/** PASS / FAIL by pass marks; COMPLETE = all marks in, but no subject has pass marks (ADR-0041). */
export type ExamResult = 'PASS' | 'FAIL' | 'INCOMPLETE' | 'COMPLETE';

export type ExamStatus = 'OPEN' | 'LOCKED';
export type MarkStatus = 'PRESENT' | 'ABSENT' | 'EXEMPT';

export interface ExamListItem {
  id: string;
  name: string;
  examType: { name: string; code: string };
  academicYear: { id: string; name: string };
  appliesTo: { classId: string; label: string };
  /** null = every branch. */
  branch: { id: string; name: string } | null;
  startsOn: string;
  endsOn: string;
  status: ExamStatus;
  negativeMarks: boolean;
  subjectCount: number;
  marksEntered: number;
  internalExams: ExamPart[];
  consolidatedExams: WeightedExamPart[];
  ownWeight: number | null;
}

/** An exam taken in by another one (ADR-0043). */
export interface ExamPart {
  id: string;
  name: string;
  examType: { name: string; code: string };
  startsOn: string;
  endsOn: string;
  status: ExamStatus;
}

/** Counts with `weight` % in the consolidated report card. */
export interface WeightedExamPart extends ExamPart {
  weight: number;
}

export interface ExamSubjectInfo {
  examSubjectId: string;
  subjectId: string;
  code: string;
  name: string;
  maxMarks: number;
  /** null = no pass mark (ADR-0041). */
  passMarks: number | null;
  examDate: string | null;
  /** What the exam covers in this subject ("Ch 1-4, Trigonometry"). */
  portion: string | null;
  /** The syllabus chapters the exam covers in this subject (ADR-0037), in syllabus order. */
  chapters: { id: string; name: string }[];
}

/** GET /exams/subject-options: the subjects of the part of the structure chosen for an exam. */
export interface ExamSubjectOptions {
  appliesTo: { classId: string; label: string };
  /** How many active sections take part. */
  sections: number;
  /** Sections with no subjects attached yet: they take every subject of the exam. */
  sectionsWithoutSubjects: number;
  /** Subjects attached to those sections (or classes above them). */
  subjects: {
    id: string;
    code: string;
    name: string;
    /** How many of the sections have it. */
    sections: number;
    /** Where it is attached, e.g. "Junior (1st Year) › BiPC". */
    attachedTo: string[];
    /** The subject's syllabus chapters in use, to tick. */
    chapters: { id: string; name: string }[];
  }[];
  /** The organization's other active subjects. */
  otherSubjects: {
    id: string;
    code: string;
    name: string;
    chapters: { id: string; name: string }[];
  }[];
}

export interface ExamDetail {
  id: string;
  name: string;
  examType: { id: string; name: string; code: string };
  academicYear: { id: string; name: string };
  appliesTo: { classId: string; label: string };
  branch: { id: string; name: string } | null;
  startsOn: string;
  endsOn: string;
  status: ExamStatus;
  /** Marks may go below zero (negative marking, ADR-0041). */
  negativeMarks: boolean;
  /** The grades used: the exam's own (`own`) or the organization's default; null = no grades. */
  gradingScheme: { id: string; name: string; own: boolean } | null;
  subjects: ExamSubjectInfo[];
  sections: {
    id: string;
    label: string;
    branchId: string;
    branchName: string;
    /** The exam's subjects this section has. */
    subjectIds: string[];
    students: number;
    marksExpected: number;
    marksEntered: number;
    canEnter: boolean;
  }[];
  uploadCount: number;
  /** Exams whose marks are added to this one's (ADR-0043). */
  internalExams: ExamPart[];
  /** The other exams of the consolidated report card; this exam takes `ownWeight` %. */
  consolidatedExams: WeightedExamPart[];
  ownWeight: number | null;
}

export interface MarkCell {
  status: MarkStatus;
  marks: number | null;
  /** Results of an exam with internal exams: below the pass marks of one of the parts. */
  failed?: boolean;
}

/** GET /exams/:id/remarks?sectionId= (ADR-0043). */
export interface ExamRemarks {
  exam: { id: string; name: string; status: ExamStatus };
  section: { id: string; label: string; branchId: string };
  canEnter: boolean;
  students: {
    studentId: string;
    admissionNo: string;
    fullName: string;
    rollNo: string | null;
    percentage: number | null;
    grade: string | null;
    result: ExamResult;
    remark: string | null;
  }[];
}

export interface MarksGrid {
  exam: { id: string; name: string; status: ExamStatus; negativeMarks: boolean };
  section: { id: string; label: string; branchId: string };
  subjects: ExamSubjectInfo[];
  canEnter: boolean;
  students: {
    studentId: string;
    admissionNo: string;
    fullName: string;
    rollNo: string | null;
    /** subject id -> mark */
    marks: Record<string, MarkCell>;
  }[];
}

export interface MarksUploadResult {
  totalRows: number;
  readyRows: number;
  marksToSave: number;
  saved: number;
  excluded: {
    row: number;
    admissionNo: string | null;
    reasons: string[];
    values: Record<string, string>;
  }[];
  subjects: string[];
  unknownColumns: string[];
  upload: { id: string; code: string } | null;
}

export interface MarksUpload {
  id: string;
  code: string;
  number: number;
  examId: string;
  fileName: string | null;
  totalRows: number;
  savedCount: number;
  excludedCount: number;
  uploadedByName: string;
  createdAt: string;
  excludedRows?: MarksUploadResult['excluded'];
  exam?: { id: string; name: string };
}

export interface ExamResults {
  exam: { id: string; name: string; status: ExamStatus; negativeMarks: boolean };
  gradingScheme: GradingScheme | null;
  subjects: ExamSubjectInfo[];
  /** The sections shown. */
  sections: { id: string; label: string; branchId: string }[];
  /** Every section of the exam the user may see, to choose from. */
  visibleSections: { id: string; label: string; branchId: string }[];
  /** Students found, on all pages together; `students` is one page when a page is asked for. */
  total: number;
  summary: {
    students: number;
    passed: number;
    failed: number;
    incomplete: number;
    /** All marks in, in an exam without pass marks (ADR-0041). */
    complete: number;
    averagePercentage: number | null;
  };
  /** Over everyone in the exam (ADR-0042). */
  classFigures: ClassFigures;
  students: {
    studentId: string;
    admissionNo: string;
    fullName: string;
    rollNo: string | null;
    section: { id: string; label: string };
    /** The student's subjects in this exam (their section's, plus any with a mark). */
    subjectIds: string[];
    marks: Record<string, MarkCell>;
    total: number;
    maxTotal: number;
    percentage: number | null;
    result: ExamResult;
    /** subject id -> grade (ADR-0037); empty without a grading scheme. */
    subjectGrades: Record<string, string>;
    grade: string | null;
    gpa: number | null;
    sectionRank: number | null;
    examRank: number | null;
    /** subject id -> rank in that subject over the whole exam (ADR-0041). */
    subjectRanks: Record<string, number>;
  }[];
}

// --- Evaluation part 2 (backend ADR-0037) --------------------------------------------------------

export interface GradingBand {
  grade: string;
  minPercentage: number;
  gradePoint: number | null;
  remark: string | null;
}

/** GET /grading-schemes; bands highest first. */
export interface GradingScheme {
  id: string;
  name: string;
  bands: GradingBand[];
  isDefault?: boolean;
  examCount?: number;
}

/** GET /report-card-settings */
export interface ReportCardSettings {
  title: string;
  headerLine: string | null;
  footerNote: string | null;
  signatureLabels: string[];
  hasLogo: boolean;
  /** "#rrggbb"; null = gray. */
  primaryColor: string | null;
  /** The logo, very pale, behind the text. */
  watermark: boolean;
  /** The reports this type of organization has. */
  reports: Reports;
}

/** Which reports an organization has: its type decides (ADR-0043). */
export interface Reports {
  reportCard: boolean;
  internalExams: boolean;
  consolidated: boolean;
  progressReport: boolean;
}

/** GET /report-card-settings/branches: the principal's signature and stamp of a branch. */
export interface BranchImages {
  branchId: string;
  name: string;
  hasSignature: boolean;
  hasStamp: boolean;
}

/** GET /subjects/:id/chapters */
export interface SubjectChapters {
  subject: { id: string; code: string; name: string };
  chapters: { id: string; name: string; sortOrder: number; isActive: boolean }[];
}

export interface OverviewSummary {
  students: number;
  passed: number;
  failed: number;
  incomplete: number;
  /** All marks in, in an exam without pass marks (ADR-0041). */
  complete: number;
  passPercentage: number | null;
  averagePercentage: number | null;
  highestPercentage: number | null;
  toppers: {
    studentId: string;
    fullName: string;
    admissionNo: string;
    percentage: number | null;
    examRank: number | null;
  }[];
}

/** GET /exams/:id/overview */
export interface ExamOverview {
  exam: { id: string; name: string; status: ExamStatus };
  everything: OverviewSummary;
  byBranch: (OverviewSummary & { id: string; label: string })[];
  byGroup: (OverviewSummary & { id: string; label: string })[];
  bySection: (OverviewSummary & { id: string; label: string })[];
  subjects: {
    subjectId: string;
    code: string;
    name: string;
    maxMarks: number;
    students: number;
    averagePercentage: number | null;
    passPercentage: number | null;
    highest: number | null;
  }[];
  weakSubjects: ExamOverview['subjects'];
  gradeSpread: { grade: string; students: number }[] | null;
}

/** GET /exam-overview?academicYearId= */
export interface YearOverviewRow {
  id: string;
  name: string;
  examType: { name: string; code: string };
  startsOn: string;
  status: ExamStatus;
  students: number;
  passed: number;
  failed: number;
  incomplete: number;
  complete: number;
  passPercentage: number | null;
  averagePercentage: number | null;
}

/** GET /portal/students/:id/exams/:examId (the list leaves out `subjects`). */
export interface PortalExamResult {
  exam: {
    id: string;
    name: string;
    examType: string;
    startsOn: string;
    endsOn: string;
    /** Has a consolidated report card (ADR-0043). */
    consolidated?: boolean;
  };
  section: string;
  subjects?: {
    code: string;
    name: string;
    maxMarks: number;
    passMarks: number | null;
    status: MarkStatus | null;
    marks: number | null;
    grade: string | null;
    failed?: boolean;
  }[];
  total: number;
  maxTotal: number;
  percentage: number | null;
  result: ExamResult;
  grade: string | null;
  gpa: number | null;
  sectionRank: number | null;
}

// --- Public exams and progress reports (backend ADR-0042) ----------------------------------------

export type PublicExamStage = 'FIRST_YEAR' | 'FIRST_YEAR_BETTERMENT' | 'SECOND_YEAR' | 'ENTRANCE';

export interface PublicExamPaper {
  id: string;
  code: string;
  name: string;
  maxMarks: number;
}

/** GET /public-exam-types: a board or entrance exam, e.g. Jr Inter IPE, with its papers. */
export interface PublicExamType {
  id: string;
  name: string;
  code: string;
  stage: PublicExamStage;
  isActive: boolean;
  papers: PublicExamPaper[];
  resultCount: number;
}

/** A student's official result in one public exam. */
export interface PublicExamResult {
  id: string;
  type: { id: string; name: string; code: string; stage: PublicExamStage };
  hallTicket: string | null;
  applicationNo: string | null;
  /** marks: null = absent. */
  marks: (PublicExamPaper & { marks: number | null })[];
  total: number | null;
  maxTotal: number | null;
  percentage: number | null;
  grade: string | null;
  result: string | null;
  rank: number | null;
  categoryRank: number | null;
  category: string | null;
  examMode: string | null;
  note: string | null;
}

/** GET /public-exam-results: a result with its student and place. */
export interface PublicExamResultRow extends PublicExamResult {
  student: { id: string; fullName: string; admissionNo: string };
  academicYear: string;
  branch: { id: string; name: string };
  section: string;
  createdAt: string;
}

/** POST /public-exam-results/upload */
export interface PublicResultsUpload {
  totalRows: number;
  readyRows: number;
  excluded: { row: number; admissionNo: string | null; reasons: string[] }[];
  papers: string[];
  unknownColumns: string[];
  saved: number;
  replaced: number;
}

/** A student's marks in one exam, in the progress and marks reports. */
export interface ExamOfStudent {
  /** subject id -> mark */
  marks: Record<string, MarkCell>;
  /** subject id -> rank over the whole exam */
  subjectRanks: Record<string, number>;
  total: number;
  maxTotal: number;
  percentage: number | null;
  result: ExamResult;
  rank: number | null;
  /** Wrote at least one paper. */
  attended: boolean;
}

/** The class average total and the five best totals of an exam. */
export interface ClassFigures {
  students: number;
  averageTotal: number | null;
  topFive: number[];
}

/** GET /progress-reports/:studentId */
export interface ProgressReport {
  organizationName: string;
  student: {
    id: string;
    fullName: string;
    admissionNo: string;
    section: string;
    academicYear: string;
    rollNo: string | null;
    branch: string;
    parentName: string | null;
  };
  period: { from: string | null; to: string | null };
  examTypes: {
    type: { id: string; name: string; code: string };
    subjects: { subjectId: string; code: string; name: string }[];
    exams: (ExamOfStudent & {
      id: string;
      name: string;
      date: string;
      /** The average % of the exams of this type up to this one. */
      cpi: number | null;
      classFigures: ClassFigures;
    })[];
    cpi: number | null;
    averageRank: number | null;
  }[];
  publicExams: {
    results: PublicExamResult[];
    overall: { total: number; maxTotal: number; percentage: number } | null;
  };
  attendance: {
    months: { month: string; marked: number; present: number; absent: number; late: number }[];
    marked: number;
    present: number;
    absent: number;
    /** Days present but late (counted in `present` too). */
    late: number;
    percentage: number | null;
  } | null;
}

/** POST /marks-report: chosen students x every exam of some types between two days. */
export interface MarksReport {
  exams: {
    id: string;
    name: string;
    date: string;
    type: { id: string; name: string; code: string };
    subjects: { subjectId: string; code: string; name: string; maxMarks: number }[];
    classFigures: ClassFigures;
  }[];
  students: {
    id: string;
    admissionNo: string;
    fullName: string;
    attended: number;
    absent: number;
    /** exam id -> the student's marks; not there when absent for all of it or without marks */
    results: Record<string, ExamOfStudent>;
  }[];
}
