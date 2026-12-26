import React, {useMemo, useState} from 'react';
import {ArrowLeft, CheckCircle2, LogOut, Printer, RotateCcw, XCircle} from 'lucide-react';
import {ASSETS, CENTER_CONTACT} from '../lib/catalog';
import {ECZ_QUIZ_SETS, calculateEczGrade, type QuizSet} from '../lib/eczQuizzes';
import type {QuizAttempt} from '../types';

interface QuizzesViewProps {
  attempts: QuizAttempt[];
  isAuthenticated: boolean;
  onSaveAttempt?: (input: {
    subject: string;
    quizTitle: string;
    score: number;
    totalQuestions: number;
    eczGrade: string;
  }) => Promise<void>;
  onBack?: () => void;
  onSignOut?: () => void;
  standalone?: boolean;
}

const QUIZ_SUBJECTS = ['All', 'Mathematics', 'Biology', 'Chemistry', 'Physics', 'English', 'Exam Prep'];

export function QuizzesView({
  attempts,
  isAuthenticated,
  onSaveAttempt,
  onBack,
  onSignOut,
  standalone = false,
}: QuizzesViewProps) {
  const [subjectFilter, setSubjectFilter] = useState('All');
  const [selectedSet, setSelectedSet] = useState<QuizSet | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const filteredSets = useMemo(
    () =>
      subjectFilter === 'All'
        ? ECZ_QUIZ_SETS
        : ECZ_QUIZ_SETS.filter((q) => q.subject === subjectFilter),
    [subjectFilter],
  );

  const handleStart = (quiz: QuizSet) => {
    setSelectedSet(quiz);
    setAnswers({});
    setSubmitted(false);
    setSavedNotice(false);
  };

  const handleSubmit = async () => {
    if (!selectedSet) return;
    setSubmitted(true);
    const score = selectedSet.questions.filter((q) => answers[q.id] === q.correctIndex).length;
    const eczGrade = calculateEczGrade(score, selectedSet.questions.length);

    if (isAuthenticated && onSaveAttempt) {
      setSaving(true);
      try {
        await onSaveAttempt({
          subject: selectedSet.subject,
          quizTitle: selectedSet.title,
          score,
          totalQuestions: selectedSet.questions.length,
          eczGrade,
        });
        setSavedNotice(true);
      } finally {
        setSaving(false);
      }
    }
  };

  const content = (
    <div className="space-y-6">
      {!selectedSet ? (
        <>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 no-print">
            <div className="space-y-1">
              <p className="text-xs font-medium text-[#0F4C3A]">ECZ &amp; Form 1–6 Past-Paper Practice</p>
              <h2 className="font-serif text-2xl font-semibold text-[#13201B]">
                Interactive quizzes &amp; printable study sheets
              </h2>
              <p className="text-sm text-[#52605A]">
                Practice Biology, Chemistry, Physics, Mathematics, English, and Form 1–2 papers graded on the ECZ 9-point scale.
              </p>
            </div>
            {standalone && onBack && (
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#52605A] hover:text-[#13201B] cursor-pointer whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to Website
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#F1F2EE] rounded-md overflow-x-auto no-print">
            {QUIZ_SUBJECTS.map((subj) => (
              <button
                key={subj}
                type="button"
                onClick={() => setSubjectFilter(subj)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  subjectFilter === subj
                    ? 'bg-white text-[#13201B] shadow-xs'
                    : 'text-[#52605A] hover:text-[#13201B]'
                }`}
              >
                {subj}
              </button>
            ))}
          </div>

          <div className="grid md:grid-cols-2 gap-4 no-print">
            {filteredSets.map((quiz) => (
              <div
                key={quiz.id}
                className="bg-white border border-[#E2E5DE] rounded-lg p-6 flex flex-col justify-between gap-5"
              >
                <div className="space-y-2">
                  <p className="text-xs text-[#52605A]">
                    {quiz.subject} · {quiz.paperCode} · {quiz.level}
                  </p>
                  <h3 className="font-serif text-lg font-semibold text-[#13201B]">{quiz.title}</h3>
                  <p className="text-xs text-[#52605A] tabular-nums">
                    {quiz.questions.length} questions · ~{quiz.durationMinutes} min
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => handleStart(quiz)}
                    className="px-4 py-2 text-xs font-semibold bg-[#0F4C3A] text-white rounded-md hover:bg-[#0B3A2C] transition-colors cursor-pointer"
                  >
                    Start Quiz
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleStart(quiz);
                      window.setTimeout(() => window.print(), 180);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#E2E5DE] text-[#13201B] bg-white rounded-md hover:bg-[#F9F9F7] cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5 text-[#0F4C3A]" />
                    Print Sheet
                  </button>
                </div>
              </div>
            ))}
          </div>

          {attempts.length > 0 && (
            <section className="bg-white border border-[#E2E5DE] rounded-lg overflow-x-auto no-print">
              <div className="px-5 py-4 border-b border-[#E2E5DE]">
                <h3 className="font-serif text-base font-semibold text-[#13201B]">Recent Quiz Attempts</h3>
              </div>
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F9F9F7] border-b border-[#E2E5DE] text-xs font-medium text-[#52605A]">
                  <tr>
                    <th className="px-4 py-3">Learner</th>
                    <th className="px-4 py-3">Quiz</th>
                    <th className="px-4 py-3 text-right">Score</th>
                    <th className="px-4 py-3">ECZ Grade</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E5DE]">
                  {attempts.slice(0, 10).map((att) => (
                    <tr key={att.id}>
                      <td className="px-4 py-3 font-medium text-[#13201B]">{att.studentName}</td>
                      <td className="px-4 py-3 text-[#52605A]">{att.quizTitle}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {att.score}/{att.totalQuestions}
                      </td>
                      <td className="px-4 py-3 font-medium text-[#0F4C3A]">{att.eczGrade}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}
        </>
      ) : (
        <div className="space-y-6 print-sheet">
          {/* Print-only worksheet header */}
          <div className="print-only border-b-2 border-[#0F4C3A] pb-4 mb-6">
            <div className="flex items-center gap-3">
              <img
                src={ASSETS.logoMark}
                alt="KingsBridge Tuition Center logo"
                className="w-10 h-10 object-contain shrink-0"
              />
              <div>
                <h1 className="font-serif text-2xl font-semibold text-[#13201B]">
                  KingsBridge Tuition Center — Monze, Zambia
                </h1>
                <p className="text-xs text-[#52605A]">
                  Founder: {CENTER_CONTACT.founderFullName} · {CENTER_CONTACT.phoneDisplay} · {selectedSet.paperCode} ({selectedSet.level})
                </p>
              </div>
            </div>
            <h2 className="font-serif text-lg font-semibold text-[#13201B] mt-2">{selectedSet.title}</h2>
            <div className="mt-4 grid grid-cols-3 gap-4 text-xs text-[#13201B]">
              <p>Learner Name: ________________________</p>
              <p>Date: ______________</p>
              <p>Score: ______ / {selectedSet.questions.length}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E5DE] pb-4 no-print">
            <div>
              <button
                type="button"
                onClick={() => setSelectedSet(null)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#52605A] hover:text-[#13201B] mb-2 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                All ECZ Quizzes
              </button>
              <h2 className="font-serif text-2xl font-semibold text-[#13201B]">{selectedSet.title}</h2>
              <p className="text-xs text-[#52605A]">
                {selectedSet.paperCode} · {selectedSet.level} · {Object.keys(answers).length}/{selectedSet.questions.length} answered
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-[#E2E5DE] bg-white text-[#13201B] rounded-md hover:bg-[#F1F2EE] cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 text-[#0F4C3A]" />
                Print Practice Sheet
              </button>
              {submitted && (
                <button
                  type="button"
                  onClick={() => handleStart(selectedSet)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border border-[#E2E5DE] bg-white text-[#13201B] rounded-md hover:bg-[#F1F2EE] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Retry Quiz
                </button>
              )}
            </div>
          </div>

          {submitted && (() => {
            const score = selectedSet.questions.filter((q) => answers[q.id] === q.correctIndex).length;
            const total = selectedSet.questions.length;
            const eczGrade = calculateEczGrade(score, total);
            return (
              <div className="bg-[#E8F0ED] border border-[#0F4C3A]/20 rounded-lg p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-[#0F4C3A]">Result &amp; ECZ Grade</p>
                  <h3 className="font-serif text-2xl font-semibold text-[#13201B]">{eczGrade}</h3>
                  <p className="text-xs text-[#52605A]">
                    {saving
                      ? 'Saving score to your portal...'
                      : savedNotice
                        ? 'Score saved to your KingsBridge progress record.'
                        : isAuthenticated
                          ? 'Attempt recorded.'
                          : 'Sign in to save practice scores to your student portal.'}
                  </p>
                </div>
                <p className="font-mono text-3xl font-semibold text-[#0F4C3A] tabular-nums">
                  {score} / {total}
                </p>
              </div>
            );
          })()}

          <div className="space-y-4">
            {selectedSet.questions.map((q, idx) => {
              const chosen = answers[q.id];
              const isCorrect = submitted && chosen === q.correctIndex;
              return (
                <div key={q.id} className="bg-white border border-[#E2E5DE] rounded-lg p-5 space-y-4">
                  <p className="text-sm font-semibold text-[#13201B]">
                    <span className="font-mono text-[#9C7125] mr-2">{idx + 1}.</span>
                    {q.prompt}
                  </p>
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    {q.options.map((opt, optIdx) => {
                      const active = chosen === optIdx;
                      const showRight = submitted && optIdx === q.correctIndex;
                      const showWrong = submitted && active && optIdx !== q.correctIndex;
                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={submitted}
                          onClick={() => setAnswers((prev) => ({...prev, [q.id]: optIdx}))}
                          className={`text-left px-3.5 py-2.5 text-sm rounded-md border transition-colors cursor-pointer disabled:cursor-default ${
                            showRight
                              ? 'border-[#0F4C3A] bg-[#E8F0ED] text-[#0F4C3A] font-medium'
                              : showWrong
                                ? 'border-[#B42318] bg-[#FEE4E2] text-[#B42318]'
                                : active
                                  ? 'border-[#0F4C3A] bg-[#F1F2EE] text-[#13201B] font-medium'
                                  : 'border-[#E2E5DE] bg-white text-[#13201B] hover:bg-[#F9F9F7]'
                          }`}
                        >
                          {String.fromCharCode(65 + optIdx)}. {opt}
                        </button>
                      );
                    })}
                  </div>
                  <div className="print-only pt-2 border-t border-dashed border-[#E2E5DE] text-[11px] text-[#52605A]">
                    Working / Answer: ________________________________________________________________
                  </div>
                  {submitted && (
                    <div className="flex items-start gap-2 text-xs text-[#52605A] pt-2 border-t border-[#E2E5DE] no-print">
                      {isCorrect ? (
                        <CheckCircle2 className="w-4 h-4 text-[#0F4C3A] shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="w-4 h-4 text-[#B42318] shrink-0 mt-0.5" />
                      )}
                      <span>
                        <strong className="text-[#13201B]">{isCorrect ? 'Correct.' : 'Explanation:'}</strong> {q.explanation}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {!submitted && (
            <div className="flex items-center justify-between pt-2 no-print">
              <p className="text-xs text-[#52605A]">
                {Object.keys(answers).length < selectedSet.questions.length
                  ? 'You can submit once all questions are answered.'
                  : 'All questions answered — ready to mark.'}
              </p>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={Object.keys(answers).length === 0}
                className="px-6 py-2.5 text-sm font-semibold bg-[#0F4C3A] text-white rounded-md hover:bg-[#0B3A2C] disabled:opacity-50 cursor-pointer"
              >
                Mark Quiz &amp; Show ECZ Grade
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );

  if (standalone) {
    return (
      <div className="min-h-screen bg-[#F9F9F7] text-[#13201B]">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-[#E2E5DE] px-4 sm:px-6 flex items-center justify-between gap-3 no-print">
          <button
            type="button"
            onClick={onBack}
            className="font-serif text-lg sm:text-xl font-semibold tracking-tight text-[#13201B] cursor-pointer whitespace-nowrap"
          >
            KingsBridge
          </button>
          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline text-xs text-[#52605A]">Monze, Zambia · ECZ Practice Center</span>
            {isAuthenticated && onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                aria-label="Log out"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-[#B42318] sm:text-[#B42318] sm:bg-[#FEF3F2] border border-[#B42318]/30 rounded-md hover:bg-[#912018] sm:hover:bg-[#FEE4E2] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span>Log Out</span>
              </button>
            )}
          </div>
        </header>
        <main className="max-w-5xl mx-auto px-6 py-10">{content}</main>
      </div>
    );
  }

  return content;
}
