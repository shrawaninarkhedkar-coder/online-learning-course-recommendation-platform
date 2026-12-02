'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { Award, CheckCircle2, ChevronRight, ClipboardCheck, PlayCircle } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { apiFetch, Course, Quiz } from '@/lib/api';

export default function LearnPage() {
  const params = useParams<{ courseId: string }>();
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const courseId = params.courseId;

  const [course, setCourse] = useState<Course | null>(null);
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [activeLessonId, setActiveLessonId] = useState<string>('');
  const [completedIds, setCompletedIds] = useState<Set<string>>(new Set());
  const [showQuiz, setShowQuiz] = useState(false);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [quizResult, setQuizResult] = useState<any>(null);
  const [certificate, setCertificate] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!courseId) return;
    Promise.all([
      apiFetch<Course>(`/courses/${courseId}`),
      apiFetch<Quiz | null>(`/quizzes/course/${courseId}`).catch(() => null),
    ]).then(([c, q]) => {
      setCourse(c);
      setQuiz(q);
      const requestedLesson = searchParams.get('lesson');
      setActiveLessonId(requestedLesson || c.lessons[0]?.id || '');
    });
  }, [courseId, searchParams]);

  useEffect(() => {
    if (!user || !courseId) return;
    apiFetch<any[]>('/enrollments/my')
      .then((list) => {
        const enr = list.find((e) => e.courseId === courseId);
        if (enr) {
          setCompletedIds(new Set(enr.progress.filter((p: any) => p.completed).map((p: any) => p.lessonId)));
        }
      })
      .catch(() => undefined);
    apiFetch<any[]>('/enrollments/certificates')
      .then((certs) => {
        const match = certs.find((c) => c.courseId === courseId);
        if (match) setCertificate(match);
      })
      .catch(() => undefined);
  }, [user, courseId]);

  if (!course) {
    return <div className="h-96 animate-pulse rounded-3xl bg-slate-200" />;
  }

  const activeLesson = course.lessons.find((l) => l.id === activeLessonId) || course.lessons[0];

  const markLessonComplete = async () => {
    if (!user || !activeLesson) return;
    setSaving(true);
    try {
      const res = await apiFetch<{ progress: any; certificate: any }>('/progress', {
        method: 'POST',
        body: JSON.stringify({
          courseId,
          lessonId: activeLesson.id,
          secondsWatched: activeLesson.durationS,
          completed: true,
        }),
      });
      const nextCompleted = new Set(completedIds);
      nextCompleted.add(activeLesson.id);
      setCompletedIds(nextCompleted);
      if (res.certificate) setCertificate(res.certificate);

      const idx = course.lessons.findIndex((l) => l.id === activeLesson.id);
      if (idx >= 0 && idx + 1 < course.lessons.length) {
        setActiveLessonId(course.lessons[idx + 1].id);
      } else if (quiz) {
        setShowQuiz(true);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleVideoProgress = async (currentTime: number, duration: number) => {
    if (!user || !activeLesson || !duration) return;
    if (currentTime / duration >= 0.9 && !completedIds.has(activeLesson.id)) {
      await markLessonComplete();
    }
  };

  const submitQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quiz) return;
    const arr = quiz.items.map((_, idx) => answers[idx] ?? 0);
    const res = await apiFetch(`/quizzes/${quiz.id}/attempt`, {
      method: 'POST',
      body: JSON.stringify({ answers: arr }),
    });
    setQuizResult(res);
    if (res.certificate) setCertificate(res.certificate);
  };

  const pct = course.lessons.length
    ? Math.round((completedIds.size / course.lessons.length) * 100)
    : 0;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      {/* Main Player Area */}
      <div className="lg:col-span-2 space-y-5">
        <div className="flex items-center justify-between">
          <Link href={`/courses/${course.id}`} className="text-sm font-semibold text-indigo-600 hover:underline">
            &larr; Back to {course.title}
          </Link>
          <span className="text-xs font-semibold text-slate-600">Progress: {pct}%</span>
        </div>

        {activeLesson && (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="aspect-video bg-slate-900">
              <video
                key={activeLesson.id}
                src={
                  activeLesson.videoUrl ||
                  'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4'
                }
                controls
                onTimeUpdate={(e) => {
                  const vid = e.currentTarget;
                  handleVideoProgress(vid.currentTime, vid.duration);
                }}
                className="h-full w-full"
              />
            </div>
            <div className="p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="text-xl font-bold text-slate-900">
                  {activeLesson.order}. {activeLesson.title}
                </h1>
                <button
                  onClick={markLessonComplete}
                  disabled={saving || !user}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {completedIds.has(activeLesson.id) ? 'Completed — Next' : 'Mark Complete & Continue'}
                </button>
              </div>
              <div className="rounded-xl bg-slate-50 p-4 text-sm leading-relaxed text-slate-700 whitespace-pre-line">
                {activeLesson.contentMd}
              </div>
            </div>
          </div>
        )}

        {certificate && (
          <div className="flex items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-900">
            <div className="flex items-center gap-3">
              <Award className="h-8 w-8 text-emerald-600" />
              <div>
                <p className="text-sm font-bold">Course Completed! Certificate Issued</p>
                <p className="text-xs text-emerald-700">Verification Code: {certificate.code}</p>
              </div>
            </div>
            <Link
              href="/profile"
              className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              View Certificate
            </Link>
          </div>
        )}
      </div>

      {/* Lesson Sidebar + Quiz Trigger */}
      <aside className="space-y-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">Lessons</h2>
          <div className="mt-3 space-y-2">
            {course.lessons.map((l) => {
              const done = completedIds.has(l.id);
              const isCurrent = l.id === activeLesson?.id;
              return (
                <button
                  key={l.id}
                  onClick={() => setActiveLessonId(l.id)}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm transition ${
                    isCurrent ? 'bg-indigo-50 font-semibold text-indigo-700' : 'hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {done ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                    ) : (
                      <PlayCircle className="h-4 w-4 text-slate-400 shrink-0" />
                    )}
                    <span className="line-clamp-1">
                      {l.order}. {l.title}
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 opacity-50" />
                </button>
              );
            })}
          </div>

          {quiz && (
            <button
              onClick={() => setShowQuiz(true)}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 py-2.5 text-sm font-semibold text-indigo-700 hover:bg-indigo-100"
            >
              <ClipboardCheck className="h-4 w-4" />
              Take Course Quiz ({quiz.items.length} Qs)
            </button>
          )}
        </div>
      </aside>

      {/* Quiz Modal */}
      {showQuiz && quiz && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">{quiz.title}</h2>
              <button onClick={() => setShowQuiz(false)} className="text-sm text-slate-500 hover:text-slate-800">
                Close
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">Passing threshold: {quiz.passPct}%</p>

            <form onSubmit={submitQuiz} className="mt-4 space-y-5">
              {quiz.items.map((item, qIdx) => (
                <div key={qIdx} className="rounded-xl border border-slate-200 p-4">
                  <p className="text-sm font-semibold text-slate-900">
                    {qIdx + 1}. {item.q}
                  </p>
                  <div className="mt-2 space-y-1.5">
                    {item.options.map((opt, oIdx) => (
                      <label key={oIdx} className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                        <input
                          type="radio"
                          name={`q-${qIdx}`}
                          checked={(answers[qIdx] ?? -1) === oIdx}
                          onChange={() => setAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))}
                          required
                        />
                        <span>{opt}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}

              {quizResult && (
                <div
                  className={`rounded-xl p-4 text-sm font-semibold ${
                    quizResult.attempt.passed
                      ? 'bg-emerald-50 text-emerald-800'
                      : 'bg-rose-50 text-rose-800'
                  }`}
                >
                  Score: {quizResult.attempt.scorePct}% ({quizResult.correct}/{quizResult.total} correct) —{' '}
                  {quizResult.attempt.passed ? 'Passed!' : 'Try again to reach passing score.'}
                </div>
              )}

              <button
                type="submit"
                className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Submit Quiz Answers
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
