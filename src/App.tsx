import React, {useCallback, useEffect, useRef, useState} from 'react';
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
  createEczQuiz,
  deleteEczQuiz,
  ensureUserProfile,
  fetchPortalData,
  fetchPublicCourses,
  fetchPublicTutors,
  logAttendance,
  saveQuizAttempt,
  updateSessionStatus,
} from './lib/firestoreService';
import type {QuizSet} from './lib/eczQuizzes';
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
  const [customQuizzes, setCustomQuizzes] = useState<QuizSet[]>([]);
  const [resources, setResources] = useState<ResourceItem[]>([]);
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [tutorInvites, setTutorInvites] = useState<TutorInvite[]>([]);
  const [adminInvites, setAdminInvites] = useState<AdminInvite[]>([]);
  const [publicTutors, setPublicTutors] = useState<PublicTutor[]>([]);
  const [myAssignedSubjects, setMyAssignedSubjects] = useState<string[]>([]);
  const [myPermissions, setMyPermissions] = useState<string[]>([]);
  const [activeSession, setActiveSession] = useState<ClassSession>(PREVIEW_SESSION);
  const [classroomStageMode, setClassroomStageMode] = useState<'whiteboard' | 'video'>('whiteboard');
  const pendingLiveLinkRef = useRef<{roomId: string; subject: string; title: string} | null>(null);

  useEffect(() => {
    void testConnection();
    void fetchPublicCourses().then((remote) => {
      if (remote.length > 0) setPublicCourses(remote);
    });
    void fetchPublicTutors().then((remote) => {
      setPublicTutors(remote);
    });
    const params = new URLSearchParams(window.location.search);
    const requestedView = params.get('view');
    const rawRoom = (params.get('room') || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
    if (requestedView === 'live' && rawRoom) {
      const subject = (params.get('subject') || 'Live Class').slice(0, 60);
      const title = (params.get('title') || `${subject} Live Class`).slice(0, 120);
      pendingLiveLinkRef.current = {roomId: rawRoom, subject, title};
      setActiveSession({
        id: `instant-${rawRoom}`,
        courseId: 'live-shared',
        courseTitle: title,
        subject,
        tutorName: 'KingsBridge Tutor',
        dateLabel: 'Live Now',
        startTime: 'Now',
        endTime: 'Live',
        mode: 'Online Live',
        roomId: rawRoom,
        meetingProvider: 'Jitsi Built-In',
        meetingUrl: '',
        status: 'Live',
        visibility: 'enrolled',
      });
      setClassroomStageMode('video');
      setView('classroom');
    } else if (requestedView === 'quizzes') {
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
      setCustomQuizzes(data.customQuizzes || []);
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

      // If user arrived via a shared ?view=live&room=... link, open that exact room directly after sign-in
      const pending = pendingLiveLinkRef.current;
      if (pending) {
        pendingLiveLinkRef.current = null;
        const matched = data.sessions.find((s) => s.roomId === pending.roomId);
        const targetSession: ClassSession = matched || {
          id: `instant-${pending.roomId}`,
          courseId: 'live-shared',
          courseTitle: pending.title,
          subject: pending.subject,
          tutorName: 'KingsBridge Tutor',
          dateLabel: 'Live Now',
          startTime: 'Now',
          endTime: 'Live',
          mode: 'Online Live',
          roomId: pending.roomId,
          meetingProvider: 'Jitsi Built-In',
          meetingUrl: '',
          status: 'Live',
          visibility: 'enrolled',
        };
        if (staffFlag || canLearnerAttendSession(targetSession, data.students, staffFlag)) {
          setAuthError('');
          setActiveSession(targetSession);
          setClassroomStageMode('video');
          setView('classroom');
        } else {
          setAuthError(
            `Access locked: You have not paid for ${targetSession.subject} (${targetSession.courseTitle}). Go to Fees & MoMo to pay K100/month and unlock this subject.`,
          );
          setView('portal');
        }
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
        setCustomQuizzes([]);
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
    if (!pendingLiveLinkRef.current) setView('portal');
  };

  const handleEmailSignIn = async (email: string, password: string) => {
    setAuthError('');
    await signInWithEmail(email, password);
    if (!pendingLiveLinkRef.current) setView('portal');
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
          onBack={() => {
            pendingLiveLinkRef.current = null;
            if (window.location.search) {
              window.history.replaceState({}, '', window.location.pathname);
            }
            setView(profile ? 'portal' : 'public');
          }}
          onSignOut={profile ? handleSignOut : undefined}
          isAuthenticated={Boolean(profile)}
          isStaff={isStaff}
          isAdmin={isAdmin}
          onLogAttendance={profile ? handleClassroomAttendance : undefined}
          onStartLiveClass={isStaff ? () => handleSetActiveSessionStatus('Live') : undefined}
          onEndLiveClass={isStaff ? () => handleSetActiveSessionStatus('Completed') : undefined}
          onSignIn={!profile ? handleOpenSignIn : undefined}
          initialStageMode={classroomStageMode}
        />
      ) : view === 'quizzes' ? (
        <QuizzesView
          standalone
          attempts={quizAttempts}
          customQuizzes={customQuizzes}
          isAuthenticated={Boolean(profile)}
          isStaff={isStaff}
          isAdmin={isAdmin}
          isOwner={Boolean(profile && isDirectorOwnerEmail(profile.email))}
          currentUserId={profile?.uid || ''}
          currentUserName={profile?.displayName || 'Tutor'}
          assignedSubjects={myAssignedSubjects}
          students={students}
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
          onCreateQuiz={
            profile && isStaff
              ? async (input) => {
                  const created = await createEczQuiz(input);
                  setCustomQuizzes((prev) => [created, ...prev]);
                  return created;
                }
              : undefined
          }
          onDeleteQuiz={
            profile && isStaff
              ? async (quizId) => {
                  await deleteEczQuiz(quizId);
                  setCustomQuizzes((prev) => prev.filter((q) => q.id !== quizId));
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
          customQuizzes={customQuizzes}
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
