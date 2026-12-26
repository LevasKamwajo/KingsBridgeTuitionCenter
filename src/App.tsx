import React, {useCallback, useEffect, useState} from 'react';
import {onAuthStateChanged, signInWithPopup, signOut} from 'firebase/auth';
import {auth, googleProvider, testConnection, ADMIN_EMAIL} from './lib/firebase';
import {
  ensureUserProfile,
  fetchPortalData,
  fetchPublicCourses,
  fetchPublicTutors,
  logAttendance,
  saveQuizAttempt,
} from './lib/firestoreService';
import {PREVIEW_RESOURCES, PREVIEW_SESSION, PUBLIC_COURSES_FALLBACK} from './lib/catalog';
import {ErrorBoundary} from './components/ErrorBoundary';
import {PublicView} from './components/PublicView';
import {PortalView} from './components/PortalView';
import {LiveClassroomView} from './components/LiveClassroomView';
import {QuizzesView} from './components/QuizzesView';
import {OfflineBanner} from './components/PWAInstallButton';
import type {
  Assessment,
  AttendanceRecord,
  ClassSession,
  Course,
  Inquiry,
  Invoice,
  PaymentReceipt,
  PublicTutor,
  QuizAttempt,
  ResourceItem,
  Student,
  TutorInvite,
  UserProfile,
} from './types';

type AppView = 'public' | 'portal' | 'classroom' | 'quizzes';

export default function App() {
  const [view, setView] = useState<AppView>('public');
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [portalLoading, setPortalLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const [publicCourses, setPublicCourses] = useState<Course[]>(PUBLIC_COURSES_FALLBACK);
  const [courses, setCourses] = useState<Course[]>([]);
  const [sessions, setSessions] = useState<ClassSession[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<PaymentReceipt[]>([]);
  const [quizAttempts, setQuizAttempts] = useState<QuizAttempt[]>([]);
  const [resources, setResources] = useState<ResourceItem[]>([]);
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [tutorInvites, setTutorInvites] = useState<TutorInvite[]>([]);
  const [publicTutors, setPublicTutors] = useState<PublicTutor[]>([]);
  const [activeSession, setActiveSession] = useState<ClassSession>(PREVIEW_SESSION);

  useEffect(() => {
    void testConnection();
    void fetchPublicCourses().then((remote) => {
      if (remote.length > 0) setPublicCourses(remote);
    });
    void fetchPublicTutors().then((remote) => {
      setPublicTutors(remote);
    });
  }, []);

  const isAdmin = Boolean(
    profile &&
      (profile.role === 'admin' ||
        (auth.currentUser?.emailVerified &&
          profile.email.toLowerCase() === ADMIN_EMAIL.toLowerCase())),
  );

  const isStaff = Boolean(isAdmin || profile?.role === 'tutor');

  const loadPortal = useCallback(async (userProfile: UserProfile) => {
    setPortalLoading(true);
    try {
      const adminFlag =
        userProfile.role === 'admin' ||
        (Boolean(auth.currentUser?.emailVerified) &&
          userProfile.email.toLowerCase() === ADMIN_EMAIL.toLowerCase());
      const staffFlag = adminFlag || userProfile.role === 'tutor';
      const data = await fetchPortalData(userProfile.uid, adminFlag, staffFlag);
      setCourses(data.courses);
      if (data.courses.length > 0) setPublicCourses(data.courses);
      setSessions(data.sessions);
      setStudents(data.students);
      setAttendance(data.attendance);
      setAssessments(data.assessments);
      setInvoices(data.invoices);
      setPayments(data.payments);
      setQuizAttempts(data.quizAttempts);
      setResources(data.resources);
      setInquiries(data.inquiries);
      setTutorInvites(data.tutorInvites);
      if (adminFlag) {
        setPublicTutors(data.publicTutors);
      } else {
        void fetchPublicTutors().then(setPublicTutors);
      }
    } catch (err) {
      console.error('Portal load error:', err);
    } finally {
      setPortalLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        try {
          const userProf = await ensureUserProfile({
            uid: fbUser.uid,
            displayName: fbUser.displayName,
            email: fbUser.email,
            emailVerified: fbUser.emailVerified,
          });
          setProfile(userProf);
          await loadPortal(userProf);
        } catch (err) {
          console.error('Profile setup error:', err);
        }
      } else {
        setProfile(null);
        setCourses([]);
        setSessions([]);
        setStudents([]);
        setAttendance([]);
        setAssessments([]);
        setInvoices([]);
        setPayments([]);
        setQuizAttempts([]);
        setResources([]);
        setInquiries([]);
        setTutorInvites([]);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [loadPortal]);

  const handleSignIn = async () => {
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
      setView('portal');
    } catch (err) {
      console.error('Sign in failed:', err);
      const code = (err as {code?: string})?.code || '';
      const msg = err instanceof Error ? err.message : '';
      if (code === 'auth/popup-blocked' || msg.includes('disallowed_useragent') || code === 'auth/operation-not-supported-in-this-environment') {
        setAuthError('Sign-in was blocked by this in-app browser. Tap the menu (⋮) and choose "Open in Chrome", then try again.');
      } else {
        setAuthError('Sign-in was cancelled or blocked. If opened from WhatsApp, tap ⋮ and choose "Open in Chrome".');
      }
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setView('public');
  };

  const handleOpenClassroom = (sess: ClassSession) => {
    setActiveSession(sess);
    setView('classroom');
  };

  const handleClassroomAttendance = async () => {
    if (!profile) return;
    await logAttendance({
      sessionId: activeSession.id,
      courseTitle: activeSession.courseTitle,
      studentId: students[0]?.id || profile.uid,
      studentName: students[0]?.fullName || profile.displayName,
      parentUid: profile.uid,
      dateLabel: activeSession.dateLabel || new Date().toLocaleDateString('en-ZM'),
      status: 'Present',
      joinedVia: 'Online Classroom',
    });
    await loadPortal(profile);
  };

  return (
    <ErrorBoundary>
      {authError && view === 'public' && (
        <div className="bg-[#FEE4E2] border-b border-[#B42318]/20 text-[#B42318] text-xs font-medium px-6 py-2 text-center">
          {authError}
        </div>
      )}

      {view === 'classroom' ? (
        <LiveClassroomView
          session={activeSession}
          resources={resources.length > 0 ? resources : PREVIEW_RESOURCES}
          userId={profile?.uid || 'guest-visitor'}
          userName={profile?.displayName || 'Guest Learner'}
          userRole={profile ? (isAdmin ? 'Founder / Director' : isStaff ? 'Tutor' : 'Student / Parent') : 'Visitor'}
          onBack={() => setView(profile ? 'portal' : 'public')}
          isAuthenticated={Boolean(profile)}
          onLogAttendance={profile ? handleClassroomAttendance : undefined}
        />
      ) : view === 'quizzes' ? (
        <QuizzesView
          standalone
          attempts={quizAttempts}
          isAuthenticated={Boolean(profile)}
          onBack={() => setView(profile ? 'portal' : 'public')}
          onSaveAttempt={
            profile
              ? async (data) => {
                  await saveQuizAttempt({
                    studentName: students[0]?.fullName || profile.displayName,
                    ...data,
                  });
                  await loadPortal(profile);
                }
              : undefined
          }
        />
      ) : view === 'portal' && profile ? (
        <PortalView
          profile={profile}
          isAdmin={isAdmin}
          isStaff={isStaff}
          loading={portalLoading || !authReady}
          courses={courses}
          sessions={sessions}
          students={students}
          attendance={attendance}
          assessments={assessments}
          invoices={invoices}
          payments={payments}
          quizAttempts={quizAttempts}
          resources={resources}
          inquiries={inquiries}
          tutorInvites={tutorInvites}
          publicTutors={publicTutors}
          onRefresh={() => loadPortal(profile)}
          onOpenClassroom={handleOpenClassroom}
          onViewPublicSite={() => setView('public')}
          onSignOut={handleSignOut}
        />
      ) : (
        <PublicView
          courses={publicCourses}
          publicTutors={publicTutors}
          isSignedIn={Boolean(profile)}
          onEnterPortal={() => setView('portal')}
          onOpenDemoClassroom={() => handleOpenClassroom(sessions[0] || PREVIEW_SESSION)}
          onOpenQuizzes={() => setView('quizzes')}
          onSignIn={handleSignIn}
        />
      )}
      <OfflineBanner />
    </ErrorBoundary>
  );
}
