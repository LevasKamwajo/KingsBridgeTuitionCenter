import React, {useCallback, useEffect, useState} from 'react';
import {onAuthStateChanged, signInWithPopup, signOut} from 'firebase/auth';
import {
  auth,
  googleProvider,
  sendResetEmail,
  signInWithEmail,
  testConnection,
  isDirectorOwnerEmail,
} from './lib/firebase';
import {
  ensureUserProfile,
  fetchPortalData,
  fetchPublicCourses,
  fetchPublicTutors,
  logAttendance,
  saveQuizAttempt,
  updateSessionStatus,
} from './lib/firestoreService';
import {PREVIEW_RESOURCES, PREVIEW_SESSION, PUBLIC_COURSES_FALLBACK, canLearnerAttendSession} from './lib/catalog';
import {ErrorBoundary} from './components/ErrorBoundary';
import {PublicView} from './components/PublicView';
import {PortalView} from './components/PortalView';
import {LiveClassroomView} from './components/LiveClassroomView';
import {QuizzesView} from './components/QuizzesView';
import {OfflineBanner} from './components/PWAInstallButton';
import {SignInModal} from './components/SignInModal';
import type {
  AdminInvite,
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
  const [showSignInModal, setShowSignInModal] = useState(false);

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
  const [adminInvites, setAdminInvites] = useState<AdminInvite[]>([]);
  const [publicTutors, setPublicTutors] = useState<PublicTutor[]>([]);
  const [myAssignedSubjects, setMyAssignedSubjects] = useState<string[]>([]);
  const [myPermissions, setMyPermissions] = useState<string[]>([]);
  const [activeSession, setActiveSession] = useState<ClassSession>(PREVIEW_SESSION);
  const [classroomStageMode, setClassroomStageMode] = useState<'whiteboard' | 'video'>('whiteboard');

  useEffect(() => {
    void testConnection();
    void fetchPublicCourses().then((remote) => {
      if (remote.length > 0) setPublicCourses(remote);
    });
    void fetchPublicTutors().then((remote) => {
      setPublicTutors(remote);
    });
    const requestedView = new URLSearchParams(window.location.search).get('view');
    if (requestedView === 'quizzes') {
      setView('quizzes');
    } else if (requestedView === 'portal') {
      setView('portal');
    }
  }, []);

  const isAdmin = Boolean(
    profile &&
      (profile.role === 'admin' ||
        (auth.currentUser?.emailVerified && isDirectorOwnerEmail(profile.email))),
  );

  const isStaff = Boolean(isAdmin || profile?.role === 'tutor');

  const loadPortal = useCallback(async (userProfile: UserProfile) => {
    setPortalLoading(true);
    try {
      const adminFlag =
        userProfile.role === 'admin' ||
        (Boolean(auth.currentUser?.emailVerified) && isDirectorOwnerEmail(userProfile.email));
      const staffFlag = adminFlag || userProfile.role === 'tutor';
      const data = await fetchPortalData(userProfile.uid, adminFlag, staffFlag, userProfile.email);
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
      setAdminInvites(data.adminInvites);
      setMyAssignedSubjects(data.myAssignedSubjects || []);
      setMyPermissions(data.myPermissions || []);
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
        setAdminInvites([]);
        setMyAssignedSubjects([]);
        setMyPermissions([]);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [loadPortal]);

  const handleOpenSignIn = () => {
    setAuthError('');
    setShowSignInModal(true);
  };

  const handleGoogleSignIn = async () => {
    setAuthError('');
    await signInWithPopup(auth, googleProvider);
    setView('portal');
  };

  const handleEmailSignIn = async (email: string, password: string) => {
    setAuthError('');
    await signInWithEmail(email, password);
    setView('portal');
  };

  const handleResetPassword = async (email: string) => {
    await sendResetEmail(email);
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setView('public');
  };

  const handleOpenClassroom = (sess: ClassSession, stageMode: 'whiteboard' | 'video' = 'whiteboard') => {
    if (profile && !isStaff && !canLearnerAttendSession(sess, students, isStaff)) {
      setAuthError(
        `Access locked: You have not paid for ${sess.subject} (${sess.courseTitle}). Go to Fees & MoMo to pay K100/month and unlock this subject.`,
      );
      setView('portal');
      return;
    }
    setAuthError('');
    setActiveSession(sess);
    setClassroomStageMode(stageMode);
    setView('classroom');
  };

  const handleClassroomAttendance = async () => {
    if (!profile) return;
    if (!isStaff && !canLearnerAttendSession(activeSession, students, isStaff)) {
      return;
    }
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

  const handleSetActiveSessionStatus = async (nextStatus: 'Live' | 'Completed') => {
    const targetId = activeSession.id;
    setActiveSession((prev) => ({...prev, status: nextStatus}));
    setSessions((prev) => prev.map((s) => (s.id === targetId ? {...s, status: nextStatus} : s)));
    if (profile && isStaff && targetId && !targetId.startsWith('instant-') && targetId !== 'preview-session') {
      try {
        await updateSessionStatus(targetId, nextStatus);
        void loadPortal(profile);
      } catch (err) {
        console.error('Could not update session status:', err);
      }
    }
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
          userRole={profile ? (profile.position || (isAdmin ? 'Director / Admin' : isStaff ? 'Tutor' : 'Student / Parent')) : 'Visitor'}
          onBack={() => setView(profile ? 'portal' : 'public')}
          onSignOut={profile ? handleSignOut : undefined}
          isAuthenticated={Boolean(profile)}
          isStaff={isStaff}
          isAdmin={isAdmin}
          onLogAttendance={profile ? handleClassroomAttendance : undefined}
          onStartLiveClass={isStaff ? () => handleSetActiveSessionStatus('Live') : undefined}
          onEndLiveClass={isStaff ? () => handleSetActiveSessionStatus('Completed') : undefined}
          initialStageMode={classroomStageMode}
        />
      ) : view === 'quizzes' ? (
        <QuizzesView
          standalone
          attempts={quizAttempts}
          isAuthenticated={Boolean(profile)}
          onBack={() => setView(profile ? 'portal' : 'public')}
          onSignOut={profile ? handleSignOut : undefined}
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
          adminInvites={adminInvites}
          publicTutors={publicTutors}
          myAssignedSubjects={myAssignedSubjects}
          myPermissions={myPermissions}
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
          onSignIn={handleOpenSignIn}
          onSignOut={handleSignOut}
        />
      )}
      {showSignInModal && (
        <SignInModal
          onClose={() => setShowSignInModal(false)}
          onGoogleSignIn={handleGoogleSignIn}
          onEmailSignIn={handleEmailSignIn}
          onResetPassword={handleResetPassword}
        />
      )}
      <OfflineBanner />
    </ErrorBoundary>
  );
}
