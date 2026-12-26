import React, {useMemo, useState} from 'react';
import {
  BookOpen,
  Calendar,
  CheckSquare,
  ClipboardCheck,
  Copy,
  CreditCard,
  FileText,
  Globe,
  GraduationCap,
  Inbox,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Plus,
  Printer,
  Search,
  Trash2,
  UserPlus,
  Users,
  Video,
} from 'lucide-react';
import {ASSETS, CENTER_CONTACT, LEARNER_LEVELS, PREVIEW_SESSION, buildWhatsAppUrl, formatCurrency} from '../lib/catalog';
import {
  createAssessment,
  createClassSession,
  createCourse,
  createInvoice,
  createResource,
  createStudent,
  createTutorInvite,
  deletePublicTutor,
  deleteResource,
  deleteStudentRecord,
  deleteTutorInvite,
  logAttendance,
  saveQuizAttempt,
  seedSampleCenterData,
  submitMobileMoneyPayment,
  updateAllCourseFees,
  updateInquiryStatus,
  updateInvoiceStatus,
  updateSessionStatus,
  updateStudentFeeStatus,
  upsertPublicTutor,
  verifyMobileMoneyPayment,
} from '../lib/firestoreService';
import {QuizzesView} from './QuizzesView';
import {FeeReceiptModal, ReportCardModal} from './ReportCardModal';
import {PWAInstallButton} from './PWAInstallButton';
import type {
  Assessment,
  AttendanceRecord,
  AttendanceStatus,
  ClassFormat,
  ClassSession,
  Course,
  FeeStatus,
  Inquiry,
  InquiryStatus,
  Invoice,
  MeetingProvider,
  MobileMoneyNetwork,
  PaymentReceipt,
  PortalTab,
  PublicTutor,
  QuizAttempt,
  ResourceItem,
  ResourceKind,
  SessionStatus,
  Student,
  SubjectCategory,
  TutorInvite,
  UserProfile,
} from '../types';

interface PortalViewProps {
  profile: UserProfile;
  isAdmin: boolean;
  isStaff: boolean;
  loading: boolean;
  courses: Course[];
  sessions: ClassSession[];
  students: Student[];
  attendance: AttendanceRecord[];
  assessments: Assessment[];
  invoices: Invoice[];
  payments: PaymentReceipt[];
  quizAttempts: QuizAttempt[];
  resources: ResourceItem[];
  inquiries: Inquiry[];
  tutorInvites: TutorInvite[];
  publicTutors: PublicTutor[];
  onRefresh: () => Promise<void>;
  onOpenClassroom: (session: ClassSession) => void;
  onViewPublicSite: () => void;
  onSignOut: () => void;
}

export function PortalView({
  profile,
  isAdmin,
  isStaff,
  loading,
  courses,
  sessions,
  students,
  attendance,
  assessments,
  invoices,
  payments,
  quizAttempts,
  resources,
  inquiries,
  tutorInvites,
  publicTutors,
  onRefresh,
  onOpenClassroom,
  onViewPublicSite,
  onSignOut,
}: PortalViewProps) {
  const [activeTab, setActiveTab] = useState<PortalTab>('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [toast, setToast] = useState('');
  const [reportStudent, setReportStudent] = useState<Student | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<PaymentReceipt | null>(null);

  // Forms state
  const [showStudentForm, setShowStudentForm] = useState(false);
  const [stuName, setStuName] = useState('');
  const [stuGrade, setStuGrade] = useState('Grade 12');
  const [stuParentName, setStuParentName] = useState('');
  const [stuParentEmail, setStuParentEmail] = useState('');
  const [stuCourse, setStuCourse] = useState('ECZ Mathematics (4024) — SC & GCE');
  const [stuFee, setStuFee] = useState('100');
  const [stuNotes, setStuNotes] = useState('');

  const [showCourseForm, setShowCourseForm] = useState(false);
  const [courseTitle, setCourseTitle] = useState('');
  const [courseSubject, setCourseSubject] = useState<SubjectCategory>('Mathematics');
  const [courseLevel, setCourseLevel] = useState('Grades 10–12 · Forms 1–6 & GCE');
  const [courseFormat, setCourseFormat] = useState<ClassFormat>('Hybrid');
  const [courseTutor, setCourseTutor] = useState(CENTER_CONTACT.founderFullName);
  const [courseSchedule, setCourseSchedule] = useState('Tue & Thu · 16:30–18:00 CAT');
  const [courseFee, setCourseFee] = useState('100');
  const [courseDesc, setCourseDesc] = useState('');

  const [showSessionForm, setShowSessionForm] = useState(false);
  const [sessTitle, setSessTitle] = useState('ECZ Mathematics (4024) — SC & GCE');
  const [sessSubject, setSessSubject] = useState('Mathematics');
  const [sessTutor, setSessTutor] = useState(CENTER_CONTACT.founderFullName);
  const [sessDate, setSessDate] = useState('Friday');
  const [sessStart, setSessStart] = useState('16:30');
  const [sessEnd, setSessEnd] = useState('18:00');
  const [sessMode, setSessMode] = useState<ClassFormat>('Online Live');
  const [sessProvider, setSessProvider] = useState<MeetingProvider>('Jitsi Built-In');
  const [sessUrl, setSessUrl] = useState('');

  const [showGradeForm, setShowGradeForm] = useState(false);
  const [gradeStudentId, setGradeStudentId] = useState('');
  const [gradeTitle, setGradeTitle] = useState('');
  const [gradeScore, setGradeScore] = useState('78');
  const [gradeMax, setGradeMax] = useState('100');
  const [gradeLabel, setGradeLabel] = useState('1 – Distinction');
  const [gradeFeedback, setGradeFeedback] = useState('');

  const [showInvoiceForm, setShowInvoiceForm] = useState(false);
  const [invStudentId, setInvStudentId] = useState('');
  const [invPeriod, setInvPeriod] = useState('Term 1 — February');
  const [invAmount, setInvAmount] = useState('100');
  const [invDueDate, setInvDueDate] = useState('2027-02-05');

  // Mobile Money Payment Submission
  const [showPayForm, setShowPayForm] = useState(false);
  const [payInvoiceId, setPayInvoiceId] = useState('');
  const [payNetwork, setPayNetwork] = useState<MobileMoneyNetwork>('MTN MoMo');
  const [payPhone, setPayPhone] = useState('');
  const [payRef, setPayRef] = useState('');
  const [payAmount, setPayAmount] = useState('100');
  const [lastPaymentWaUrl, setLastPaymentWaUrl] = useState('');

  const [showResourceForm, setShowResourceForm] = useState(false);
  const [resCourse, setResCourse] = useState('ECZ Mathematics (4024) — SC & GCE');
  const [resTitle, setResTitle] = useState('');
  const [resKind, setResKind] = useState<ResourceKind>('Worksheet');
  const [resUrl, setResUrl] = useState('');
  const [resSummary, setResSummary] = useState('');

  // Tutor invite & public profile form
  const [showTutorForm, setShowTutorForm] = useState(false);
  const [tutorName, setTutorName] = useState('');
  const [tutorEmail, setTutorEmail] = useState('');
  const [tutorSubject, setTutorSubject] = useState('Biology · Chemistry · Physics');
  const [tutorPhone, setTutorPhone] = useState('');
  const [tutorRoleTitle, setTutorRoleTitle] = useState('Subject Tutor');
  const [tutorCredentials, setTutorCredentials] = useState('');
  const [tutorBio, setTutorBio] = useState('');
  const [tutorPhotoUrl, setTutorPhotoUrl] = useState('');
  const [tutorPublishPublic, setTutorPublishPublic] = useState(true);

  // WhatsApp announcement draft
  const [announcementText, setAnnouncementText] = useState(
    'Reminder from KingsBridge Tuition Center (Monze): Classes continue this week (in-center and online). Tuition is K100 per subject per month via MTN MoMo / Airtel Money (+260 979 197 369).',
  );

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 3400);
  };

  const navItems: Array<{id: PortalTab; label: string; Icon: React.ElementType; adminOnly?: boolean}> = [
    {id: 'overview', label: 'Overview', Icon: LayoutDashboard},
    {id: 'classroom', label: 'Live Classroom', Icon: Video},
    {id: 'quizzes', label: 'ECZ Quizzes', Icon: ClipboardCheck},
    {id: 'students', label: isStaff ? 'Students' : 'My Learners', Icon: Users},
    {id: 'schedule', label: 'Courses & Schedule', Icon: Calendar},
    {id: 'attendance', label: 'Attendance', Icon: CheckSquare},
    {id: 'grades', label: 'Progress & Grades', Icon: GraduationCap},
    {id: 'fees', label: 'Fees & MoMo', Icon: CreditCard},
    {id: 'resources', label: 'Resources', Icon: FileText},
    {id: 'inquiries', label: 'Trial Inquiries', Icon: Inbox, adminOnly: true},
    {id: 'tutors', label: 'Staff & Tutors', Icon: UserPlus, adminOnly: true},
  ];

  const visibleNav = navItems.filter((item) => !item.adminOnly || isAdmin);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.fullName.toLowerCase().includes(q) ||
        s.primaryCourse.toLowerCase().includes(q) ||
        s.parentName.toLowerCase().includes(q),
    );
  }, [students, searchQuery]);

  const totalPendingFees = useMemo(
    () => invoices.filter((i) => i.status !== 'Paid').reduce((acc, i) => acc + i.amount, 0),
    [invoices],
  );
  const newInquiryCount = inquiries.filter((i) => i.status === 'New').length;
  const pendingReceiptsCount = payments.filter((p) => p.status === 'Submitted').length;

  const handleSeedData = async () => {
    setActionBusy(true);
    try {
      await seedSampleCenterData();
      await onRefresh();
      notify('Sample KingsBridge Monze courses, learners, and sessions loaded.');
    } catch {
      notify('Could not load sample data.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stuName.trim() || !stuParentName.trim() || !stuParentEmail.trim()) return;
    setActionBusy(true);
    try {
      await createStudent({
        fullName: stuName,
        gradeLevel: stuGrade,
        parentUid: profile.uid,
        parentName: stuParentName,
        parentEmail: stuParentEmail,
        primaryCourse: stuCourse,
        monthlyFeeDue: Number(stuFee) || 0,
        status: 'Active',
        notes: stuNotes,
      });
      setStuName('');
      setStuParentName('');
      setStuParentEmail('');
      setStuNotes('');
      setShowStudentForm(false);
      await onRefresh();
      notify('Learner enrolled successfully.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseTitle.trim()) return;
    setActionBusy(true);
    try {
      await createCourse({
        title: courseTitle,
        subject: courseSubject,
        level: courseLevel,
        format: courseFormat,
        tutorName: courseTutor,
        schedule: courseSchedule,
        monthlyFee: Number(courseFee) || 0,
        capacity: 10,
        description: courseDesc,
      });
      setCourseTitle('');
      setCourseDesc('');
      setShowCourseForm(false);
      await onRefresh();
      notify('Program added to catalog.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessTitle.trim()) return;
    setActionBusy(true);
    try {
      await createClassSession({
        courseId: courses.find((c) => c.title === sessTitle)?.id || 'custom',
        courseTitle: sessTitle,
        subject: sessSubject,
        tutorName: sessTutor,
        dateLabel: sessDate,
        startTime: sessStart,
        endTime: sessEnd,
        mode: sessMode,
        meetingProvider: sessProvider,
        meetingUrl: sessUrl,
        status: 'Scheduled',
      });
      setSessUrl('');
      setShowSessionForm(false);
      await onRefresh();
      notify('Class session scheduled.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleCreateGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    const stu = students.find((s) => s.id === gradeStudentId) || students[0];
    if (!stu || !gradeTitle.trim()) return;
    setActionBusy(true);
    try {
      await createAssessment({
        studentId: stu.id,
        studentName: stu.fullName,
        parentUid: stu.parentUid || profile.uid,
        courseTitle: stu.primaryCourse,
        title: gradeTitle,
        score: Number(gradeScore) || 0,
        maxScore: Number(gradeMax) || 100,
        gradeLabel,
        feedback: gradeFeedback,
      });
      setGradeTitle('');
      setGradeFeedback('');
      setShowGradeForm(false);
      await onRefresh();
      notify('Assessment recorded.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    const stu = students.find((s) => s.id === invStudentId) || students[0];
    if (!stu || !invPeriod.trim()) return;
    setActionBusy(true);
    try {
      await createInvoice({
        studentId: stu.id,
        studentName: stu.fullName,
        parentUid: stu.parentUid || profile.uid,
        periodLabel: invPeriod,
        amount: Number(invAmount) || 0,
        dueDate: invDueDate,
        status: 'Pending',
      });
      setShowInvoiceForm(false);
      await onRefresh();
      notify('Invoice issued.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payPhone.trim() || !payRef.trim()) return;
    if (payPhone.trim().length < 6 || payRef.trim().length < 4) {
      notify('Enter a valid sender number (6+ digits) and transaction reference (4+ characters).');
      return;
    }
    const inv =
      payInvoiceId === 'invoice-manual'
        ? undefined
        : invoices.find((i) => i.id === payInvoiceId) || invoices[0];
    const studentName = inv?.studentName || students[0]?.fullName || profile.displayName;
    const periodLabel = inv?.periodLabel || 'Current Term';
    const amount = Number(payAmount) || inv?.amount || 100;

    const waUrl = buildWhatsAppUrl(
      [
        `Hello ${CENTER_CONTACT.founderFullName}, I have submitted a Mobile Money tuition payment for KingsBridge Tuition Center:`,
        `- Learner: ${studentName}`,
        `- Period: ${periodLabel}`,
        `- Network: ${payNetwork}`,
        `- Amount: K${amount}`,
        `- Sender Number: ${payPhone.trim()}`,
        `- Reference ID: ${payRef.trim()}`,
      ].join('\n'),
    );
    setLastPaymentWaUrl(waUrl);
    const link = document.createElement('a');
    link.href = waUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setActionBusy(true);
    try {
      await submitMobileMoneyPayment({
        invoiceId: inv?.id || 'invoice-manual',
        studentName,
        periodLabel,
        network: payNetwork,
        senderPhone: payPhone,
        reference: payRef,
        amount,
      });
      setPayRef('');
      setPayPhone('');
      setShowPayForm(false);
      await onRefresh();
      notify('Payment reference saved and opened in WhatsApp for confirmation.');
    } catch {
      notify('Could not save payment reference in the portal, but WhatsApp proof was opened.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleCreateResource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resTitle.trim()) return;
    setActionBusy(true);
    try {
      await createResource({
        courseTitle: resCourse,
        title: resTitle,
        kind: resKind,
        url: resUrl,
        summary: resSummary,
        authorName: profile.displayName,
      });
      setResTitle('');
      setResUrl('');
      setResSummary('');
      setShowResourceForm(false);
      await onRefresh();
      notify('Resource published.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleInviteTutor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tutorName.trim() || !tutorEmail.trim()) return;
    setActionBusy(true);
    try {
      await createTutorInvite({
        fullName: tutorName,
        email: tutorEmail,
        subjectArea: tutorSubject,
        phone: tutorPhone,
      });
      if (tutorPublishPublic) {
        const pubId = tutorEmail.trim().toLowerCase().replace(/[^a-z0-9]/g, '_').slice(0, 80);
        await upsertPublicTutor({
          id: pubId,
          fullName: tutorName,
          roleTitle: tutorRoleTitle || 'Subject Tutor',
          credentials: tutorCredentials,
          subjects: tutorSubject,
          bio: tutorBio,
          photoUrl: tutorPhotoUrl,
          isPublic: true,
        });
      }
      setTutorName('');
      setTutorEmail('');
      setTutorPhone('');
      setTutorCredentials('');
      setTutorBio('');
      setTutorPhotoUrl('');
      setShowTutorForm(false);
      await onRefresh();
      notify(
        tutorPublishPublic
          ? 'Tutor login granted and published to the public website.'
          : 'Tutor login access added. They can now sign in with Google.',
      );
    } catch {
      notify('Could not save tutor record. Please check the email and try again.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleMarkAttendance = async (stu: Student, sess: ClassSession, status: AttendanceStatus) => {
    setActionBusy(true);
    try {
      await logAttendance({
        sessionId: sess.id,
        courseTitle: sess.courseTitle,
        studentId: stu.id,
        studentName: stu.fullName,
        parentUid: stu.parentUid || profile.uid,
        dateLabel: sess.dateLabel,
        status,
        joinedVia: isStaff ? 'Manual Log' : 'Online Classroom',
      });
      await onRefresh();
      notify(`Marked ${stu.fullName} as ${status}.`);
    } finally {
      setActionBusy(false);
    }
  };

  const currentTabLabel = visibleNav.find((n) => n.id === activeTab)?.label || 'Overview';
  const roleLabel = isAdmin ? 'Founder / Director' : isStaff ? 'Tutor' : 'Parent / Student';

  return (
    <div className="min-h-screen bg-[#F9F9F7] flex">
      {/* Sidebar */}
      <aside className="hidden md:flex w-64 flex-col bg-white border-r border-[#E2E5DE] shrink-0 no-print">
        <div className="h-16 px-6 flex items-center border-b border-[#E2E5DE]">
          <button
            type="button"
            onClick={onViewPublicSite}
            className="inline-flex items-center gap-2.5 font-serif text-xl font-semibold tracking-tight text-[#13201B] cursor-pointer"
          >
            <img
              src={ASSETS.logoMark}
              alt="KingsBridge Tuition Center logo"
              className="w-8 h-8 object-contain shrink-0"
            />
            <span>KingsBridge</span>
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {visibleNav.map(({id, label, Icon}) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`w-full flex items-center justify-between px-3 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                activeTab === id
                  ? 'bg-[#E8F0ED] text-[#0F4C3A]'
                  : 'text-[#52605A] hover:bg-[#F1F2EE] hover:text-[#13201B]'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon className="w-4 h-4 shrink-0" />
                {label}
              </span>
              {id === 'inquiries' && newInquiryCount > 0 && (
                <span className="font-mono text-xs tabular-nums text-[#0F4C3A]">{newInquiryCount}</span>
              )}
              {id === 'fees' && isAdmin && pendingReceiptsCount > 0 && (
                <span className="font-mono text-xs tabular-nums text-[#9C7125]">{pendingReceiptsCount}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-[#E2E5DE] space-y-3">
          <PWAInstallButton compact />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#13201B] truncate">{profile.displayName}</p>
            <p className="text-xs text-[#52605A] truncate">
              {roleLabel} · {profile.email}
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-medium">
            <button
              type="button"
              onClick={onViewPublicSite}
              className="inline-flex items-center gap-1 text-[#52605A] hover:text-[#13201B] cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" />
              Website
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1 text-[#52605A] hover:text-[#B42318] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 no-print">
        <header className="h-16 bg-white border-b border-[#E2E5DE] px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-sm text-[#52605A] hidden sm:inline">KingsBridge Monze /</span>
            <h1 className="font-serif text-lg font-semibold text-[#13201B] truncate">{currentTabLabel}</h1>
          </div>

          <button
            type="button"
            onClick={() => onOpenClassroom(sessions[0] || PREVIEW_SESSION)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#0F4C3A] text-white rounded-md hover:bg-[#0B3A2C] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Video className="w-3.5 h-3.5" />
            Enter Classroom
          </button>
        </header>

        {/* Mobile Tab Bar */}
        <div className="md:hidden bg-white border-b border-[#E2E5DE] px-3 py-2 flex items-center gap-1 overflow-x-auto">
          {visibleNav.map(({id, label}) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap shrink-0 ${
                activeTab === id ? 'bg-[#E8F0ED] text-[#0F4C3A]' : 'text-[#52605A]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <main className="flex-1 p-6 max-w-6xl w-full mx-auto space-y-6">
          {toast && (
            <div className="bg-[#E8F0ED] border border-[#0F4C3A]/20 text-[#0F4C3A] text-sm font-medium px-4 py-2.5 rounded-md">
              {toast}
            </div>
          )}

          {isAdmin && !loading && courses.length === 0 && students.length === 0 && (
            <div className="bg-white border border-[#E2E5DE] rounded-lg p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="font-serif text-lg font-semibold text-[#13201B]">Start with sample Monze center records</h2>
                <p className="text-sm text-[#52605A]">
                  Populate starter ECZ courses, learners, live sessions, mock grades, invoices, and past-paper notes in Firestore.
                </p>
              </div>
              <button
                type="button"
                disabled={actionBusy}
                onClick={handleSeedData}
                className="px-4 py-2 text-xs font-semibold bg-[#0F4C3A] text-white rounded-md hover:bg-[#0B3A2C] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {actionBusy ? 'Loading...' : 'Load Sample Data'}
              </button>
            </div>
          )}

          {/* OVERVIEW TAB */}
          {activeTab === 'overview' && (
            <div className="space-y-8">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-[#E2E5DE] rounded-lg p-5">
                  <p className="text-xs text-[#52605A]">{isStaff ? 'Enrolled Learners' : 'Linked Learners'}</p>
                  <p className="mt-2 font-mono text-2xl font-semibold text-[#13201B] tabular-nums">{students.length}</p>
                </div>
                <div className="bg-white border border-[#E2E5DE] rounded-lg p-5">
                  <p className="text-xs text-[#52605A]">Scheduled Classes</p>
                  <p className="mt-2 font-mono text-2xl font-semibold text-[#13201B] tabular-nums">{sessions.length}</p>
                </div>
                <div className="bg-white border border-[#E2E5DE] rounded-lg p-5">
                  <p className="text-xs text-[#52605A]">ECZ Quiz Attempts</p>
                  <p className="mt-2 font-mono text-2xl font-semibold text-[#13201B] tabular-nums">{quizAttempts.length}</p>
                </div>
                <div className="bg-white border border-[#E2E5DE] rounded-lg p-5">
                  <p className="text-xs text-[#52605A]">{isAdmin ? 'Open Tuition Fees' : 'Balance Due'}</p>
                  <p className="mt-2 font-mono text-2xl font-semibold text-[#13201B] tabular-nums">
                    {formatCurrency(totalPendingFees)}
                  </p>
                </div>
              </div>

              <div className="grid lg:grid-cols-12 gap-6">
                <section className="lg:col-span-7 bg-white border border-[#E2E5DE] rounded-lg p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-serif text-lg font-semibold text-[#13201B]">Upcoming Classes</h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('schedule')}
                      className="text-xs font-semibold text-[#0F4C3A] underline underline-offset-4 cursor-pointer"
                    >
                      View Schedule
                    </button>
                  </div>
                  {sessions.length === 0 ? (
                    <div className="py-6 text-sm text-[#52605A] flex items-center justify-between gap-4">
                      <span>No sessions scheduled yet. Launch the instant classroom room to test it live.</span>
                      <button
                        type="button"
                        onClick={() => onOpenClassroom(PREVIEW_SESSION)}
                        className="text-xs font-semibold text-[#0F4C3A] underline whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Open Room
                      </button>
                    </div>
                  ) : (
                    <div className="divide-y divide-[#E2E5DE]">
                      {sessions.slice(0, 5).map((sess) => (
                        <div key={sess.id} className="py-3.5 flex items-center justify-between gap-4">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#13201B] truncate">{sess.courseTitle}</p>
                            <p className="text-xs text-[#52605A]">
                              {sess.dateLabel} · {sess.startTime}–{sess.endTime} · {sess.mode} · {sess.status}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onOpenClassroom(sess)}
                            className="px-3 py-1.5 text-xs font-semibold border border-[#0F4C3A] text-[#0F4C3A] rounded hover:bg-[#E8F0ED] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Join
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section className="lg:col-span-5 bg-white border border-[#E2E5DE] rounded-lg p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-serif text-lg font-semibold text-[#13201B]">
                      {isAdmin ? 'Recent Trial Inquiries' : 'Recent Assessments'}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab(isAdmin ? 'inquiries' : 'grades')}
                      className="text-xs font-semibold text-[#0F4C3A] underline underline-offset-4 cursor-pointer"
                    >
                      View All
                    </button>
                  </div>
                  {isAdmin ? (
                    inquiries.length === 0 ? (
                      <p className="py-6 text-sm text-[#52605A]">
                        Public trial-class requests submitted on the website will appear here.
                      </p>
                    ) : (
                      <div className="divide-y divide-[#E2E5DE]">
                        {inquiries.slice(0, 4).map((inq) => (
                          <div key={inq.id} className="py-3 space-y-0.5">
                            <div className="flex items-center justify-between text-xs text-[#52605A]">
                              <span className="font-semibold text-[#13201B]">{inq.parentName}</span>
                              <span>{inq.status}</span>
                            </div>
                            <p className="text-xs text-[#52605A]">
                              {inq.studentName} · {inq.gradeLevel} · {inq.subjectInterest}
                            </p>
                          </div>
                        ))}
                      </div>
                    )
                  ) : assessments.length === 0 ? (
                    <p className="py-6 text-sm text-[#52605A]">Tutor assessments and feedback notes will appear here.</p>
                  ) : (
                    <div className="divide-y divide-[#E2E5DE]">
                      {assessments.slice(0, 4).map((a) => (
                        <div key={a.id} className="py-3 flex items-baseline justify-between gap-4">
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[#13201B] truncate">{a.title}</p>
                            <p className="text-xs text-[#52605A] truncate">{a.studentName} · {a.gradeLabel}</p>
                          </div>
                          <span className="font-mono text-sm font-semibold text-[#0F4C3A] tabular-nums shrink-0">
                            {a.score}/{a.maxScore}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>

              {isStaff && (
                <section className="bg-white border border-[#E2E5DE] rounded-lg p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h2 className="font-serif text-lg font-semibold text-[#13201B] flex items-center gap-2">
                        <MessageSquare className="w-4 h-4 text-[#0F4C3A]" />
                        One-Click WhatsApp Announcements
                      </h2>
                      <p className="text-xs text-[#52605A] mt-0.5">
                        Pick a template to remind parents and learners about classes, exams, or K100/subject fees.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const s = sessions[0];
                          setAnnouncementText(
                            s
                              ? `KingsBridge Tuition Center (Monze) Class Reminder: ${s.courseTitle} is scheduled for ${s.dateLabel} at ${s.startTime}–${s.endTime} CAT (${s.mode}). Join online or in-center on time.`
                              : `KingsBridge Tuition Center (Monze) Class Reminder: Our next tuition session starts this week. Please log in to your KingsBridge portal to join live or confirm attendance.`,
                          );
                        }}
                        className="px-3 py-1.5 text-xs font-medium border border-[#E2E5DE] rounded-md hover:bg-[#F1F2EE] cursor-pointer"
                      >
                        Class Reminder
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setAnnouncementText(
                            `Friendly Fee Reminder from ${CENTER_CONTACT.founderFullName} (KingsBridge Tuition Center, Monze): Tuition is K100 per subject per month. Pay via MTN MoMo or Airtel Money to ${CENTER_CONTACT.phoneDisplay} and submit your SMS reference in the portal.`,
                          )
                        }
                        className="px-3 py-1.5 text-xs font-medium border border-[#E2E5DE] rounded-md hover:bg-[#F1F2EE] cursor-pointer"
                      >
                        K100 Fee Reminder
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setAnnouncementText(
                            `ECZ & Form 1–6 Exam Prep Notice (KingsBridge Monze): New Biology, Chemistry, Physics, Mathematics & English practice quizzes and printable worksheets are now live inside the app.`,
                          )
                        }
                        className="px-3 py-1.5 text-xs font-medium border border-[#E2E5DE] rounded-md hover:bg-[#F1F2EE] cursor-pointer"
                      >
                        Exam Notice
                      </button>
                    </div>
                  </div>
                  <textarea
                    rows={3}
                    value={announcementText}
                    onChange={(e) => setAnnouncementText(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#E2E5DE] rounded-md bg-[#F9F9F7] focus:outline-none focus:border-[#0F4C3A]"
                  />
                  <div className="flex flex-wrap items-center gap-3">
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(announcementText)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0F4C3A] text-white rounded-md hover:bg-[#0B3A2C]"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      Share on WhatsApp
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(announcementText);
                        notify('Announcement copied to clipboard.');
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border border-[#E2E5DE] bg-white text-[#13201B] rounded-md hover:bg-[#F1F2EE] cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      Copy Message
                    </button>
                  </div>
                </section>
              )}
            </div>
          )}

          {/* LIVE CLASSROOM TAB */}
          {activeTab === 'classroom' && (
            <div className="space-y-6">
              <div className="bg-white border border-[#E2E5DE] rounded-lg p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="font-serif text-xl font-semibold text-[#13201B]">Online Classroom Rooms</h2>
                  <p className="text-sm text-[#52605A]">
                    Select a scheduled class to launch the shared whiteboard, real-time class chat, embedded Jitsi video, and ECZ handouts.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenClassroom(PREVIEW_SESSION)}
                  className="px-4 py-2 text-xs font-semibold bg-[#0F4C3A] text-white rounded-md hover:bg-[#0B3A2C] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Open Instant Room
                </button>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                {(sessions.length > 0 ? sessions : [PREVIEW_SESSION]).map((sess) => (
                  <div key={sess.id} className="bg-white border border-[#E2E5DE] rounded-lg p-5 space-y-4">
                    <div className="space-y-1">
                      <p className="text-xs text-[#52605A]">
                        {sess.subject} · {sess.mode} · {sess.meetingProvider} · {sess.status}
                      </p>
                      <h3 className="font-serif text-lg font-semibold text-[#13201B]">{sess.courseTitle}</h3>
                      <p className="text-xs text-[#52605A]">
                        {sess.tutorName} · {sess.dateLabel} ({sess.startTime}–{sess.endTime} CAT)
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-3 border-t border-[#E2E5DE]">
                      <span className="font-mono text-xs text-[#52605A]">Room: {sess.roomId}</span>
                      <button
                        type="button"
                        onClick={() => onOpenClassroom(sess)}
                        className="px-4 py-2 text-xs font-semibold bg-[#0F4C3A] text-white rounded-md hover:bg-[#0B3A2C] cursor-pointer"
                      >
                        Launch Classroom
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ECZ QUIZZES TAB */}
          {activeTab === 'quizzes' && (
            <QuizzesView
              attempts={quizAttempts}
              isAuthenticated
              onSaveAttempt={async (data) => {
                await saveQuizAttempt({
                  studentName: students[0]?.fullName || profile.displayName,
                  ...data,
                });
                await onRefresh();
              }}
            />
          )}

          {/* STUDENTS TAB */}
          {activeTab === 'students' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="relative max-w-xs w-full">
                  <Search className="w-4 h-4 text-[#52605A] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search learner or course..."
                    className="w-full pl-9 pr-3 py-2 text-sm border border-[#E2E5DE] rounded-md bg-white focus:outline-none focus:border-[#0F4C3A]"
                  />
                </div>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setShowStudentForm((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0F4C3A] text-white rounded-md hover:bg-[#0B3A2C] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Enroll Learner
                  </button>
                )}
              </div>

              {showStudentForm && isAdmin && (
                <form onSubmit={handleCreateStudent} className="bg-white border border-[#E2E5DE] rounded-lg p-6 grid sm:grid-cols-3 gap-4">
                  <input required value={stuName} onChange={(e) => setStuName(e.target.value)} placeholder="Learner full name" className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md" />
                  <select value={stuGrade} onChange={(e) => setStuGrade(e.target.value)} className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md bg-white">
                    {LEARNER_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>{lvl}</option>
                    ))}
                  </select>
                  <input value={stuCourse} onChange={(e) => setStuCourse(e.target.value)} placeholder="Primary course" className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md" />
                  <input required value={stuParentName} onChange={(e) => setStuParentName(e.target.value)} placeholder="Parent / Guardian name" className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md" />
                  <input required type="email" value={stuParentEmail} onChange={(e) => setStuParentEmail(e.target.value)} placeholder="Parent email" className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md" />
                  <input type="number" min={0} value={stuFee} onChange={(e) => setStuFee(e.target.value)} placeholder="Monthly fee (ZMW / K)" className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md" />
                  <input value={stuNotes} onChange={(e) => setStuNotes(e.target.value)} placeholder="Learning notes (optional)" className="sm:col-span-2 px-3 py-2 text-sm border border-[#E2E5DE] rounded-md" />
                  <div className="flex items-center gap-2 justify-end">
                    <button type="button" onClick={() => setShowStudentForm(false)} className="px-3 py-2 text-xs font-medium text-[#52605A] cursor-pointer">Cancel</button>
                    <button type="submit" disabled={actionBusy} className="px-4 py-2 text-xs font-semibold bg-[#0F4C3A] text-white rounded-md cursor-pointer">Save Learner</button>
                  </div>
                </form>
              )}

              <div className="bg-white border border-[#E2E5DE] rounded-lg overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#F9F9F7] border-b border-[#E2E5DE] text-xs font-medium text-[#52605A]">
                    <tr>
                      <th className="px-4 py-3">Learner</th>
                      <th className="px-4 py-3">Grade</th>
                      <th className="px-4 py-3">Course</th>
                      <th className="px-4 py-3">Parent</th>
                      <th className="px-4 py-3 text-right">Attendance</th>
                      <th className="px-4 py-3 text-right">Fee</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E5DE]">
                    {filteredStudents.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="px-4 py-8 text-center text-[#52605A]">
                          No learner records found.
                        </td>
                      </tr>
                    ) : (
                      filteredStudents.map((s) => (
                        <tr key={s.id} className="hover:bg-[#F9F9F7]">
                          <td className="px-4 py-3 font-medium text-[#13201B] whitespace-nowrap">{s.fullName}</td>
                          <td className="px-4 py-3 text-[#52605A] whitespace-nowrap">{s.gradeLevel}</td>
                          <td className="px-4 py-3 text-[#13201B]">{s.primaryCourse}</td>
                          <td className="px-4 py-3 text-[#52605A]">{s.parentName}</td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">{s.attendanceRate}%</td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">{formatCurrency(s.monthlyFeeDue)}</td>
                          <td className="px-4 py-3">
                            {isAdmin ? (
                              <select
                                value={s.feeStatus}
                                onChange={async (e) => {
                                  await updateStudentFeeStatus(s.id, e.target.value as FeeStatus);
                                  await onRefresh();
                                  notify('Fee status updated.');
                                }}
                                className="text-xs border border-[#E2E5DE] rounded px-2 py-1 bg-white"
                              >
                                <option value="Paid">Paid</option>
                                <option value="Pending">Pending</option>
                                <option value="Overdue">Overdue</option>
                              </select>
                            ) : (
                              <span className="text-xs font-medium text-[#13201B]">{s.feeStatus}</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                title="Printable Report Card"
                                onClick={() => setReportStudent(s)}
                                className="inline-flex items-center gap-1 text-xs font-medium text-[#0F4C3A] hover:underline cursor-pointer whitespace-nowrap"
                              >
                                <Printer className="w-3.5 h-3.5" />
                                Report
                              </button>
                              {isAdmin && (
                                <button
                                  type="button"
                                  aria-label={`Remove ${s.fullName}`}
                                  onClick={async () => {
                                    await deleteStudentRecord(s.id);
                                    await onRefresh();
                                    notify('Learner removed.');
                                  }}
                                  className="text-[#52605A] hover:text-[#B42318] p-1 cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* COURSES & SCHEDULE TAB */}
          {activeTab === 'schedule' && (
            <div className="space-y-8">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <h2 className="font-serif text-xl font-semibold text-[#13201B]">Class Sessions</h2>
                  {isStaff && (
                    <button
                      type="button"
                      onClick={() => setShowSessionForm((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#0F4C3A] text-white rounded-md cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      Schedule Class
                    </button>
                  )}
                </div>

                {showSessionForm && isStaff && (
                  <form onSubmit={handleCreateSession} className="bg-white border border-[#E2E5DE] rounded-lg p-6 grid sm:grid-cols-3 gap-4">
                    <input required value={sessTitle} onChange={(e) => setSessTitle(e.target.value)} placeholder="Course title" className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md" />
                    <input value={sessSubject} onChange={(e) => setSessSubject(e.target.value)} placeholder="Subject" className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md" />
                    <input value={sessTutor} onChange={(e) => setSessTutor(e.target.value)} placeholder="Tutor name" className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md" />
                    <input value={sessDate} onChange={(e) => setSessDate(e.target.value)} placeholder="Day / Date (e.g. Friday)" className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md" />
                    <input value={sessStart} onChange={(e) => setSessStart(e.target.value)} placeholder="Start (16:30)" className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md" />
                    <input value={sessEnd} onChange={(e) => setSessEnd(e.target.value)} placeholder="End (18:00)" className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md" />
                    <select value={sessMode} onChange={(e) => setSessMode(e.target.value as ClassFormat)} className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md bg-white">
                      <option value="Online Live">Online Live</option>
                      <option value="Hybrid">Hybrid</option>
                      <option value="In-Center">In-Center</option>
                    </select>
                    <select value={sessProvider} onChange={(e) => setSessProvider(e.target.value as MeetingProvider)} className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md bg-white">
                      <option value="Jitsi Built-In">Jitsi Built-In</option>
                      <option value="Zoom">Zoom</option>
                      <option value="Google Meet">Google Meet</option>
                    </select>
                    <input value={sessUrl} onChange={(e) => setSessUrl(e.target.value)} placeholder="Optional Zoom/Meet URL" className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md" />
                    <div className="sm:col-span-3 flex justify-end gap-2">
                      <button type="button" onClick={() => setShowSessionForm(false)} className="px-3 py-2 text-xs text-[#52605A] cursor-pointer">Cancel</button>
                      <button type="submit" disabled={actionBusy} className="px-4 py-2 text-xs font-semibold bg-[#0F4C3A] text-white rounded-md cursor-pointer">Create Session</button>
                    </div>
                  </form>
                )}

                <div className="bg-white border border-[#E2E5DE] rounded-lg divide-y divide-[#E2E5DE]">
                  {sessions.length === 0 ? (
                    <p className="p-6 text-sm text-[#52605A]">No sessions scheduled yet.</p>
                  ) : (
                    sessions.map((sess) => (
                      <div key={sess.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <p className="text-sm font-semibold text-[#13201B]">{sess.courseTitle}</p>
                          <p className="text-xs text-[#52605A]">
                            {sess.dateLabel} · {sess.startTime}–{sess.endTime} CAT · {sess.tutorName} · {sess.mode} · {sess.meetingProvider}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          {isStaff && (
                            <select
                              value={sess.status}
                              onChange={async (e) => {
                                await updateSessionStatus(sess.id, e.target.value as SessionStatus);
                                await onRefresh();
                              }}
                              className="text-xs border border-[#E2E5DE] rounded px-2 py-1.5 bg-white"
                            >
                              <option value="Scheduled">Scheduled</option>
                              <option value="Live">Live</option>
                              <option value="Completed">Completed</option>
                              <option value="Cancelled">Cancelled</option>
                            </select>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenClassroom(sess)}
                            className="px-3 py-1.5 text-xs font-semibold bg-[#0F4C3A] text-white rounded cursor-pointer"
                          >
                            Launch Room
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <h2 className="font-serif text-xl font-semibold text-[#13201B] flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-[#0F4C3A]" />
                    Programs Catalog
                  </h2>
                  {isAdmin && (
                    <div className="flex items-center gap-2">
                      {courses.some((c) => c.monthlyFee !== 100) && (
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={async () => {
                            setActionBusy(true);
                            try {
                              await updateAllCourseFees(courses.map((c) => c.id), 100);
                              await onRefresh();
                              notify('All program fees updated to K100 / month.');
                            } catch {
                              notify('Could not update course fees right now.');
                            } finally {
                              setActionBusy(false);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-[#0F4C3A] text-[#0F4C3A] bg-white rounded-md hover:bg-[#E8F0ED] cursor-pointer whitespace-nowrap"
                        >
                          Set All to K100
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowCourseForm((v) => !v)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-[#E2E5DE] bg-white text-[#13201B] rounded-md cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="w-4 h-4" />
                        Add Program
                      </button>
                    </div>
                  )}
                </div>

                {showCourseForm && isAdmin && (
                  <form onSubmit={handleCreateCourse} className="bg-white border border-[#E2E5DE] rounded-lg p-6 grid sm:grid-cols-3 gap-4">
                    <input required value={courseTitle} onChange={(e) => setCourseTitle(e.target.value)} placeholder="Program title" className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md" />
                    <select value={courseSubject} onChange={(e) => setCourseSubject(e.target.value as SubjectCategory)} className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md bg-white">
                      <option value="Mathematics">Mathematics</option>
                      <option value="Sciences">Sciences</option>
                      <option value="English">English</option>
                      <option value="Exam Prep">Exam Prep</option>
                      <option value="Languages">Languages</option>
                    </select>
                    <input value={courseLevel} onChange={(e) => setCourseLevel(e.target.value)} placeholder="Level (e.g. Forms 1–6, Grades 10–12 & GCE)" className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md" />
                    <select value={courseFormat} onChange={(e) => setCourseFormat(e.target.value as ClassFormat)} className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md bg-white">
                      <option value="Hybrid">Hybrid</option>
                      <option value="Online Live">Online Live</option>
                      <option value="In-Center">In-Center</option>
                    </select>
                    <input value={courseTutor} onChange={(e) => setCourseTutor(e.target.value)} placeholder="Lead tutor" className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md" />
                    <input value={courseSchedule} onChange={(e) => setCourseSchedule(e.target.value)} placeholder="Weekly schedule (CAT)" className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md" />
                    <input type="number" min={0} value={courseFee} onChange={(e) => setCourseFee(e.target.value)} placeholder="Monthly fee (K / ZMW)" className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md" />
                    <input value={courseDesc} onChange={(e) => setCourseDesc(e.target.value)} placeholder="Short program summary" className="sm:col-span-2 px-3 py-2 text-sm border border-[#E2E5DE] rounded-md" />
                    <div className="sm:col-span-3 flex justify-end gap-2">
                      <button type="button" onClick={() => setShowCourseForm(false)} className="px-3 py-2 text-xs text-[#52605A] cursor-pointer">Cancel</button>
                      <button type="submit" disabled={actionBusy} className="px-4 py-2 text-xs font-semibold bg-[#0F4C3A] text-white rounded-md cursor-pointer">Save Program</button>
                    </div>
                  </form>
                )}

                <div className="grid md:grid-cols-2 gap-4">
                  {courses.map((c) => (
                    <div key={c.id} className="bg-white border border-[#E2E5DE] rounded-lg p-5 space-y-2">
                      <p className="text-xs text-[#52605A]">{c.subject} · {c.level} · {c.format}</p>
                      <h3 className="font-serif text-lg font-semibold text-[#13201B]">{c.title}</h3>
                      <p className="text-xs text-[#52605A]">{c.schedule} · {c.tutorName}</p>
                      <p className="font-mono text-sm font-semibold text-[#13201B] tabular-nums pt-1">{formatCurrency(c.monthlyFee)} / month</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ATTENDANCE TAB */}
          {activeTab === 'attendance' && (
            <div className="space-y-6">
              {isStaff && students.length > 0 && sessions.length > 0 && (
                <section className="bg-white border border-[#E2E5DE] rounded-lg p-6 space-y-4">
                  <h2 className="font-serif text-lg font-semibold text-[#13201B]">Quick Roll Call ({sessions[0].courseTitle})</h2>
                  <div className="divide-y divide-[#E2E5DE]">
                    {students.map((stu) => (
                      <div key={stu.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-medium text-[#13201B]">{stu.fullName}</p>
                          <p className="text-xs text-[#52605A]">{stu.gradeLevel} · {stu.primaryCourse}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          {(['Present', 'Late', 'Absent'] as AttendanceStatus[]).map((status) => (
                            <button
                              key={status}
                              type="button"
                              disabled={actionBusy}
                              onClick={() => handleMarkAttendance(stu, sessions[0], status)}
                              className="px-3 py-1 text-xs font-medium border border-[#E2E5DE] rounded hover:bg-[#E8F0ED] hover:text-[#0F4C3A] cursor-pointer"
                            >
                              {status}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              <div className="bg-white border border-[#E2E5DE] rounded-lg overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#F9F9F7] border-b border-[#E2E5DE] text-xs font-medium text-[#52605A]">
                    <tr>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Learner</th>
                      <th className="px-4 py-3">Class</th>
                      <th className="px-4 py-3">Source</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E5DE]">
                    {attendance.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-[#52605A]">
                          No attendance logs recorded yet. Online classroom check-ins and roll calls appear here.
                        </td>
                      </tr>
                    ) : (
                      attendance.map((rec) => (
                        <tr key={rec.id}>
                          <td className="px-4 py-3 font-mono text-xs text-[#52605A]">{rec.dateLabel}</td>
                          <td className="px-4 py-3 font-medium text-[#13201B]">{rec.studentName}</td>
                          <td className="px-4 py-3 text-[#52605A]">{rec.courseTitle}</td>
                          <td className="px-4 py-3 text-[#52605A]">{rec.joinedVia}</td>
                          <td className="px-4 py-3 font-medium text-[#13201B]">{rec.status}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* GRADES TAB */}
          {activeTab === 'grades' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {students.slice(0, 4).map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setReportStudent(s)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#E2E5DE] bg-white text-[#13201B] rounded-md hover:bg-[#F1F2EE] cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5 text-[#0F4C3A]" />
                      {s.fullName} Report
                    </button>
                  ))}
                </div>
                {isStaff && (
                  <button
                    type="button"
                    onClick={() => setShowGradeForm((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0F4C3A] text-white rounded-md cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Record Assessment
                  </button>
                )}
              </div>

              {showGradeForm && isStaff && (
                <form onSubmit={handleCreateGrade} className="bg-white border border-[#E2E5DE] rounded-lg p-6 grid sm:grid-cols-3 gap-4">
                  <select value={gradeStudentId} onChange={(e) => setGradeStudentId(e.target.value)} className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md bg-white">
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>{s.fullName}</option>
                    ))}
                  </select>
                  <input required value={gradeTitle} onChange={(e) => setGradeTitle(e.target.value)} placeholder="Assessment title" className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md" />
                  <input value={gradeLabel} onChange={(e) => setGradeLabel(e.target.value)} placeholder="ECZ Grade (e.g. 1 – Distinction)" className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md" />
                  <input type="number" min={0} value={gradeScore} onChange={(e) => setGradeScore(e.target.value)} placeholder="Score" className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md" />
                  <input type="number" min={1} value={gradeMax} onChange={(e) => setGradeMax(e.target.value)} placeholder="Max score" className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md" />
                  <input value={gradeFeedback} onChange={(e) => setGradeFeedback(e.target.value)} placeholder="Tutor feedback note" className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md" />
                  <div className="sm:col-span-3 flex justify-end gap-2">
                    <button type="button" onClick={() => setShowGradeForm(false)} className="px-3 py-2 text-xs text-[#52605A] cursor-pointer">Cancel</button>
                    <button type="submit" disabled={actionBusy} className="px-4 py-2 text-xs font-semibold bg-[#0F4C3A] text-white rounded-md cursor-pointer">Save Grade</button>
                  </div>
                </form>
              )}

              <div className="bg-white border border-[#E2E5DE] rounded-lg divide-y divide-[#E2E5DE]">
                {assessments.length === 0 ? (
                  <p className="p-6 text-sm text-[#52605A]">No assessment scores logged yet.</p>
                ) : (
                  assessments.map((a) => (
                    <div key={a.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <p className="text-xs text-[#52605A]">{a.studentName} · {a.courseTitle} · {a.gradeLabel}</p>
                        <h3 className="text-sm font-semibold text-[#13201B]">{a.title}</h3>
                        <p className="text-xs text-[#52605A]">{a.feedback}</p>
                      </div>
                      <div className="font-mono text-lg font-semibold text-[#0F4C3A] tabular-nums shrink-0">
                        {a.score} / {a.maxScore}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* FEES & MOBILE MONEY TAB */}
          {activeTab === 'fees' && (
            <div className="space-y-6">
              {/* Mobile Money Payment Instructions */}
              <section className="bg-white border border-[#E2E5DE] rounded-lg p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-[#0F4C3A]">Zambia Mobile Money Payments</p>
                    <h2 className="font-serif text-xl font-semibold text-[#13201B]">
                      Pay tuition via MTN MoMo, Airtel Money, or Zamtel Kwacha
                    </h2>
                    <p className="text-sm text-[#52605A]">
                      Send fees to <strong className="text-[#13201B]">{CENTER_CONTACT.founderFullName}</strong> on{' '}
                      <span className="font-mono font-semibold text-[#13201B]">{CENTER_CONTACT.phoneDisplay}</span>{' '}
                      (KingsBridge Tuition Center — Monze), then submit your transaction ID below to receive an official receipt.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowPayForm((v) => !v)}
                    className="px-4 py-2 text-xs font-semibold bg-[#0F4C3A] text-white rounded-md hover:bg-[#0B3A2C] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Submit Payment Ref
                  </button>
                </div>

                <div className="grid sm:grid-cols-3 gap-4 pt-2 border-t border-[#E2E5DE] text-xs text-[#52605A]">
                  <div>
                    <p className="font-semibold text-[#13201B]">MTN MoMo (*115#)</p>
                    <p className="mt-1">Send Money → Mobile Number → <span className="font-mono">{CENTER_CONTACT.phoneDisplay}</span> · Reference: Learner&apos;s name</p>
                  </div>
                  <div>
                    <p className="font-semibold text-[#13201B]">Airtel Money (*115#)</p>
                    <p className="mt-1">Send Money → <span className="font-mono">{CENTER_CONTACT.phoneDisplay}</span> · Confirm name: Lovewel Moonze</p>
                  </div>
                  <div>
                    <p className="font-semibold text-[#13201B]">Confirm on WhatsApp</p>
                    <p className="mt-1">
                      <a
                        href={
                          lastPaymentWaUrl ||
                          buildWhatsAppUrl(
                            `Hello ${CENTER_CONTACT.founderFullName}, I have sent tuition fees (K100/month) for KingsBridge Tuition Center via Mobile Money. Here is my payment reference:`,
                          )
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-[#0F4C3A] underline underline-offset-4"
                      >
                        {lastPaymentWaUrl ? 'Open Last Proof on WhatsApp' : 'Send Proof via WhatsApp'}
                      </a>
                    </p>
                  </div>
                </div>
              </section>

              {showPayForm && (
                <form onSubmit={handleSubmitPayment} className="bg-white border border-[#E2E5DE] rounded-lg p-6 grid sm:grid-cols-3 gap-4">
                  <select
                    value={payInvoiceId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setPayInvoiceId(nextId);
                      const matched = invoices.find((i) => i.id === nextId);
                      if (matched) setPayAmount(String(matched.amount));
                    }}
                    className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md bg-white"
                  >
                    {invoices.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.studentName} — {i.periodLabel} ({formatCurrency(i.amount)})
                      </option>
                    ))}
                    <option value="invoice-manual">General Tuition Deposit</option>
                  </select>
                  <select value={payNetwork} onChange={(e) => setPayNetwork(e.target.value as MobileMoneyNetwork)} className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md bg-white">
                    <option value="MTN MoMo">MTN MoMo</option>
                    <option value="Airtel Money">Airtel Money</option>
                    <option value="Zamtel Kwacha">Zamtel Kwacha</option>
                  </select>
                  <input required value={payPhone} onChange={(e) => setPayPhone(e.target.value)} placeholder="Sender number (+260...)" className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md" />
                  <input required value={payRef} onChange={(e) => setPayRef(e.target.value)} placeholder="SMS Transaction ID / Ref" className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md" />
                  <input type="number" min={1} required value={payAmount} onChange={(e) => setPayAmount(e.target.value)} placeholder="Amount (K)" className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md" />
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => setShowPayForm(false)} className="px-3 py-2 text-xs text-[#52605A] cursor-pointer">Cancel</button>
                    <button type="submit" disabled={actionBusy} className="px-4 py-2 text-xs font-semibold bg-[#0F4C3A] text-white rounded-md cursor-pointer">Submit Receipt</button>
                  </div>
                </form>
              )}

              {isAdmin && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setShowInvoiceForm((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border border-[#E2E5DE] bg-white text-[#13201B] rounded-md cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Issue Invoice
                  </button>
                </div>
              )}

              {showInvoiceForm && isAdmin && (
                <form onSubmit={handleCreateInvoice} className="bg-white border border-[#E2E5DE] rounded-lg p-6 grid sm:grid-cols-4 gap-4">
                  <select value={invStudentId} onChange={(e) => setInvStudentId(e.target.value)} className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md bg-white">
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>{s.fullName}</option>
                    ))}
                  </select>
                  <input required value={invPeriod} onChange={(e) => setInvPeriod(e.target.value)} placeholder="Term / Month" className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md" />
                  <input type="number" min={0} value={invAmount} onChange={(e) => setInvAmount(e.target.value)} placeholder="Amount (K / ZMW)" className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md" />
                  <input type="date" value={invDueDate} onChange={(e) => setInvDueDate(e.target.value)} className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md" />
                  <div className="sm:col-span-4 flex justify-end gap-2">
                    <button type="button" onClick={() => setShowInvoiceForm(false)} className="px-3 py-2 text-xs text-[#52605A] cursor-pointer">Cancel</button>
                    <button type="submit" disabled={actionBusy} className="px-4 py-2 text-xs font-semibold bg-[#0F4C3A] text-white rounded-md cursor-pointer">Create Invoice</button>
                  </div>
                </form>
              )}

              {/* Invoices Table */}
              <div className="bg-white border border-[#E2E5DE] rounded-lg overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#F9F9F7] border-b border-[#E2E5DE] text-xs font-medium text-[#52605A]">
                    <tr>
                      <th className="px-4 py-3">Learner</th>
                      <th className="px-4 py-3">Period</th>
                      <th className="px-4 py-3">Due Date</th>
                      <th className="px-4 py-3 text-right">Amount</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E5DE]">
                    {invoices.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-[#52605A]">No invoices issued yet.</td>
                      </tr>
                    ) : (
                      invoices.map((inv) => (
                        <tr key={inv.id}>
                          <td className="px-4 py-3 font-medium text-[#13201B]">{inv.studentName}</td>
                          <td className="px-4 py-3 text-[#52605A]">{inv.periodLabel}</td>
                          <td className="px-4 py-3 font-mono text-xs text-[#52605A] tabular-nums">{inv.dueDate}</td>
                          <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">{formatCurrency(inv.amount)}</td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              {isAdmin ? (
                                <select
                                  value={inv.status}
                                  onChange={async (e) => {
                                    await updateInvoiceStatus(inv.id, e.target.value as FeeStatus);
                                    await onRefresh();
                                    notify('Invoice status updated.');
                                  }}
                                  className="text-xs border border-[#E2E5DE] rounded px-2 py-1 bg-white"
                                >
                                  <option value="Paid">Paid</option>
                                  <option value="Pending">Pending</option>
                                  <option value="Overdue">Overdue</option>
                                </select>
                              ) : (
                                <span className="text-xs font-medium text-[#13201B]">{inv.status}</span>
                              )}
                              {isAdmin && inv.status !== 'Paid' && (
                                <a
                                  href={`https://wa.me/?text=${encodeURIComponent(
                                    `Friendly reminder from KingsBridge Tuition Center (Monze): Tuition for ${inv.studentName} (${inv.periodLabel}) is ${formatCurrency(inv.amount)} due ${inv.dueDate}. Pay via MTN MoMo / Airtel Money to ${CENTER_CONTACT.phoneDisplay}.`,
                                  )}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-xs font-medium text-[#0F4C3A] hover:underline whitespace-nowrap"
                                >
                                  Remind
                                </a>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Submitted Mobile Money Receipts */}
              <div className="bg-white border border-[#E2E5DE] rounded-lg overflow-x-auto">
                <div className="px-5 py-4 border-b border-[#E2E5DE]">
                  <h3 className="font-serif text-base font-semibold text-[#13201B]">Mobile Money Payment Receipts</h3>
                </div>
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#F9F9F7] border-b border-[#E2E5DE] text-xs font-medium text-[#52605A]">
                    <tr>
                      <th className="px-4 py-3">Receipt No.</th>
                      <th className="px-4 py-3">Learner</th>
                      <th className="px-4 py-3">Network</th>
                      <th className="px-4 py-3">Reference</th>
                      <th className="px-4 py-3 text-right">Amount</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Receipt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E5DE]">
                    {payments.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-6 text-center text-[#52605A] text-xs">
                          No Mobile Money references submitted yet.
                        </td>
                      </tr>
                    ) : (
                      payments.map((p) => (
                        <tr key={p.id}>
                          <td className="px-4 py-3 font-mono text-xs text-[#13201B]">{p.receiptNumber}</td>
                          <td className="px-4 py-3 font-medium text-[#13201B]">{p.studentName}</td>
                          <td className="px-4 py-3 text-[#52605A]">{p.network}</td>
                          <td className="px-4 py-3 font-mono text-xs text-[#52605A]">{p.reference}</td>
                          <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">{formatCurrency(p.amount)}</td>
                          <td className="px-4 py-3">
                            {isAdmin && p.status === 'Submitted' ? (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      await verifyMobileMoneyPayment(p.id, p.invoiceId, 'Verified');
                                      await onRefresh();
                                      notify('Payment verified and invoice marked Paid.');
                                    } catch {
                                      notify('Could not verify payment right now.');
                                    }
                                  }}
                                  className="px-2 py-1 text-xs font-semibold bg-[#0F4C3A] text-white rounded cursor-pointer"
                                >
                                  Verify
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      await verifyMobileMoneyPayment(p.id, p.invoiceId, 'Rejected');
                                      await onRefresh();
                                      notify('Payment marked Rejected.');
                                    } catch {
                                      notify('Could not reject payment right now.');
                                    }
                                  }}
                                  className="px-2 py-1 text-xs border border-[#E2E5DE] text-[#B42318] rounded cursor-pointer"
                                >
                                  Reject
                                </button>
                              </div>
                            ) : (
                              <span className="text-xs font-medium text-[#0F4C3A]">{p.status}</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => setActiveReceipt(p)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#0F4C3A] hover:underline cursor-pointer"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              Print
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* RESOURCES TAB */}
          {activeTab === 'resources' && (
            <div className="space-y-5">
              {isStaff && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setShowResourceForm((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0F4C3A] text-white rounded-md cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Add Resource
                  </button>
                </div>
              )}

              {showResourceForm && isStaff && (
                <form onSubmit={handleCreateResource} className="bg-white border border-[#E2E5DE] rounded-lg p-6 grid sm:grid-cols-2 gap-4">
                  <input required value={resTitle} onChange={(e) => setResTitle(e.target.value)} placeholder="Resource title" className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md" />
                  <input value={resCourse} onChange={(e) => setResCourse(e.target.value)} placeholder="Course title" className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md" />
                  <select value={resKind} onChange={(e) => setResKind(e.target.value as ResourceKind)} className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md bg-white">
                    <option value="Worksheet">Worksheet</option>
                    <option value="Lesson Notes">Lesson Notes</option>
                    <option value="Recording">Recording</option>
                    <option value="Past Paper">Past Paper</option>
                  </select>
                  <input value={resUrl} onChange={(e) => setResUrl(e.target.value)} placeholder="External URL (optional)" className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md" />
                  <input value={resSummary} onChange={(e) => setResSummary(e.target.value)} placeholder="Short summary" className="sm:col-span-2 px-3 py-2 text-sm border border-[#E2E5DE] rounded-md" />
                  <div className="sm:col-span-2 flex justify-end gap-2">
                    <button type="button" onClick={() => setShowResourceForm(false)} className="px-3 py-2 text-xs text-[#52605A] cursor-pointer">Cancel</button>
                    <button type="submit" disabled={actionBusy} className="px-4 py-2 text-xs font-semibold bg-[#0F4C3A] text-white rounded-md cursor-pointer">Publish</button>
                  </div>
                </form>
              )}

              <div className="grid md:grid-cols-2 gap-4">
                {resources.length === 0 ? (
                  <p className="text-sm text-[#52605A]">No handouts or recordings published yet.</p>
                ) : (
                  resources.map((res) => (
                    <div key={res.id} className="bg-white border border-[#E2E5DE] rounded-lg p-5 flex items-start justify-between gap-4">
                      <div className="space-y-1">
                        <p className="text-xs text-[#52605A]">{res.kind} · {res.courseTitle}</p>
                        <h3 className="text-sm font-semibold text-[#13201B]">{res.title}</h3>
                        <p className="text-xs text-[#52605A] leading-relaxed">{res.summary}</p>
                        {res.url && (
                          <a href={res.url} target="_blank" rel="noreferrer" className="text-xs font-semibold text-[#0F4C3A] underline underline-offset-4 inline-block pt-1">
                            Open Resource
                          </a>
                        )}
                      </div>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteResource(res.id);
                            await onRefresh();
                          }}
                          className="text-[#52605A] hover:text-[#B42318] p-1 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* INQUIRIES TAB (Admin) */}
          {activeTab === 'inquiries' && isAdmin && (
            <div className="bg-white border border-[#E2E5DE] rounded-lg divide-y divide-[#E2E5DE]">
              {inquiries.length === 0 ? (
                <p className="p-6 text-sm text-[#52605A]">No trial-class inquiries submitted yet.</p>
              ) : (
                inquiries.map((inq) => (
                  <div key={inq.id} className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="space-y-1">
                      <p className="text-xs text-[#52605A]">
                        {inq.gradeLevel} · {inq.subjectInterest} · {inq.preferredMode}
                      </p>
                      <h3 className="text-sm font-semibold text-[#13201B]">
                        {inq.parentName} (for {inq.studentName})
                      </h3>
                      <p className="text-xs text-[#52605A]">
                        {inq.email}{inq.phone ? ` · ${inq.phone}` : ''}
                      </p>
                      {inq.message && <p className="text-sm text-[#13201B] pt-1">{inq.message}</p>}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {inq.phone && (
                        <a
                          href={buildWhatsAppUrl(
                            `Hello ${inq.parentName}, thank you for contacting KingsBridge Tuition Center Monze regarding ${inq.studentName} (${inq.subjectInterest}). This is ${CENTER_CONTACT.founderFullName}.`,
                            inq.phone,
                          )}
                          target="_blank"
                          rel="noreferrer"
                          className="px-3 py-1.5 text-xs font-semibold border border-[#0F4C3A] text-[#0F4C3A] rounded hover:bg-[#E8F0ED] whitespace-nowrap"
                        >
                          WhatsApp
                        </a>
                      )}
                      <select
                        value={inq.status}
                        onChange={async (e) => {
                          await updateInquiryStatus(inq.id, e.target.value as InquiryStatus);
                          await onRefresh();
                          notify('Inquiry status updated.');
                        }}
                        className="text-xs border border-[#E2E5DE] rounded px-2.5 py-1.5 bg-white"
                      >
                        <option value="New">New</option>
                        <option value="Contacted">Contacted</option>
                        <option value="Booked">Booked</option>
                        <option value="Enrolled">Enrolled</option>
                      </select>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* STAFF & TUTORS TAB (Admin) */}
          {activeTab === 'tutors' && isAdmin && (
            <div className="space-y-5">
              <div className="bg-white border border-[#E2E5DE] rounded-lg p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="font-serif text-lg font-semibold text-[#13201B]">Tutor-Specific Logins</h2>
                  <p className="text-sm text-[#52605A]">
                    Add a tutor&apos;s Google email address to grant them staff access (manage classes, mark attendance, enter ECZ grades, publish notes) without billing or delete privileges.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowTutorForm((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0F4C3A] text-white rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  Add Tutor Login
                </button>
              </div>

              {showTutorForm && (
                <form onSubmit={handleInviteTutor} className="bg-white border border-[#E2E5DE] rounded-lg p-6 grid sm:grid-cols-2 gap-4">
                  <input required value={tutorName} onChange={(e) => setTutorName(e.target.value)} placeholder="Tutor full name *" className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md" />
                  <input required type="email" value={tutorEmail} onChange={(e) => setTutorEmail(e.target.value)} placeholder="Tutor Google email *" className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md" />
                  <input value={tutorRoleTitle} onChange={(e) => setTutorRoleTitle(e.target.value)} placeholder="Role (e.g. Sciences Tutor)" className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md" />
                  <input value={tutorSubject} onChange={(e) => setTutorSubject(e.target.value)} placeholder="Subjects taught" className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md" />
                  <input value={tutorCredentials} onChange={(e) => setTutorCredentials(e.target.value)} placeholder="Qualification (e.g. BSc Ed, UNZA)" className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md" />
                  <input value={tutorPhone} onChange={(e) => setTutorPhone(e.target.value)} placeholder="Phone (+260...)" className="px-3 py-2 text-sm border border-[#E2E5DE] rounded-md" />
                  <input value={tutorPhotoUrl} onChange={(e) => setTutorPhotoUrl(e.target.value)} placeholder="Optional photo URL (https://...)" className="sm:col-span-2 px-3 py-2 text-sm border border-[#E2E5DE] rounded-md" />
                  <textarea rows={2} value={tutorBio} onChange={(e) => setTutorBio(e.target.value)} placeholder="Short tutor bio shown on the public website" className="sm:col-span-2 px-3 py-2 text-sm border border-[#E2E5DE] rounded-md" />
                  <label className="sm:col-span-2 flex items-center gap-2 text-xs text-[#13201B]">
                    <input
                      type="checkbox"
                      checked={tutorPublishPublic}
                      onChange={(e) => setTutorPublishPublic(e.target.checked)}
                    />
                    Also show this tutor&apos;s public profile (name, subjects, bio &amp; photo) on the main website
                  </label>
                  <div className="sm:col-span-2 flex justify-end gap-2">
                    <button type="button" onClick={() => setShowTutorForm(false)} className="px-3 py-2 text-xs text-[#52605A] cursor-pointer">Cancel</button>
                    <button type="submit" disabled={actionBusy} className="px-4 py-2 text-xs font-semibold bg-[#0F4C3A] text-white rounded-md cursor-pointer">Grant Access &amp; Save</button>
                  </div>
                </form>
              )}

              <div className="bg-white border border-[#E2E5DE] rounded-lg divide-y divide-[#E2E5DE]">
                <div className="px-5 py-3 bg-[#F9F9F7] border-b border-[#E2E5DE]">
                  <h3 className="text-xs font-semibold text-[#52605A]">Private Tutor Login Allowlist</h3>
                </div>
                {tutorInvites.length === 0 ? (
                  <p className="p-6 text-sm text-[#52605A]">No additional tutor logins added yet. Add a tutor&apos;s Google email above.</p>
                ) : (
                  tutorInvites.map((t) => (
                    <div key={t.id} className="p-4 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold text-[#13201B]">{t.fullName}</p>
                        <p className="text-xs text-[#52605A]">
                          {t.email} · {t.subjectArea}{t.phone ? ` · ${t.phone}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-medium text-[#0F4C3A]">{t.status}</span>
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteTutorInvite(t.id);
                            await onRefresh();
                            notify('Tutor invite removed.');
                          }}
                          className="text-[#52605A] hover:text-[#B42318] p-1 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="bg-white border border-[#E2E5DE] rounded-lg divide-y divide-[#E2E5DE]">
                <div className="px-5 py-3 bg-[#F9F9F7] border-b border-[#E2E5DE]">
                  <h3 className="text-xs font-semibold text-[#52605A]">Synced Public Website Tutor Profiles</h3>
                </div>
                {publicTutors.length === 0 ? (
                  <p className="p-6 text-sm text-[#52605A]">
                    Currently only Mr. Lovewel Moonze is displayed on the website. Check the publish box when adding a tutor above to show them live.
                  </p>
                ) : (
                  publicTutors.map((pt) => (
                    <div key={pt.id} className="p-4 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold text-[#13201B]">{pt.fullName}</p>
                        <p className="text-xs text-[#52605A]">
                          {pt.roleTitle} · {pt.subjects}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={async () => {
                            await upsertPublicTutor({...pt, isPublic: !pt.isPublic});
                            await onRefresh();
                            notify(pt.isPublic ? 'Hidden from public website.' : 'Published to public website.');
                          }}
                          className="px-2.5 py-1 text-xs font-medium border border-[#E2E5DE] rounded hover:bg-[#F1F2EE] cursor-pointer"
                        >
                          {pt.isPublic ? 'Visible' : 'Hidden'}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await deletePublicTutor(pt.id);
                            await onRefresh();
                            notify('Removed from public website.');
                          }}
                          className="text-[#52605A] hover:text-[#B42318] p-1 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </main>
      </div>

      {reportStudent && (
        <ReportCardModal
          student={reportStudent}
          assessments={assessments}
          attendance={attendance}
          onClose={() => setReportStudent(null)}
        />
      )}

      {activeReceipt && (
        <FeeReceiptModal receipt={activeReceipt} onClose={() => setActiveReceipt(null)} />
      )}
    </div>
  );
}
