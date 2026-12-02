'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { CheckCircle2, Clock, Heart, PlayCircle, Star } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { CourseCard } from '@/components/CourseCard';
import { apiFetch, Course, trackInteraction } from '@/lib/api';

export default function CourseDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const courseId = params.id;

  const [course, setCourse] = useState<Course | null>(null);
  const [similar, setSimilar] = useState<Course[]>([]);
  const [ratings, setRatings] = useState<any[]>([]);
  const [enrollment, setEnrollment] = useState<any>(null);
  const [wishlisted, setWishlisted] = useState(false);
  const [stars, setStars] = useState(5);
  const [comment, setComment] = useState('');
  const [enrolling, setEnrolling] = useState(false);

  useEffect(() => {
    if (!courseId) return;
    trackInteraction(courseId, 'view');
    Promise.all([
      apiFetch<Course>(`/courses/${courseId}`),
      apiFetch<{ courses: Course[] }>(`/reco/similar?course_id=${encodeURIComponent(courseId)}&k=4`),
      apiFetch<any[]>(`/ratings/course/${courseId}`),
    ]).then(([c, sim, rats]) => {
      setCourse(c);
      setSimilar(sim.courses || []);
      setRatings(rats || []);
    });
  }, [courseId]);

  useEffect(() => {
    if (!user || !courseId) return;
    apiFetch<any[]>('/enrollments/my')
      .then((list) => setEnrollment(list.find((e) => e.courseId === courseId) || null))
      .catch(() => undefined);
    apiFetch<Course[]>('/wishlists')
      .then((list) => setWishlisted(list.some((c) => c.id === courseId)))
      .catch(() => undefined);
  }, [user, courseId]);

  const handleEnroll = async () => {
    if (!user) return;
    setEnrolling(true);
    try {
      await apiFetch('/enrollments', { method: 'POST', body: JSON.stringify({ courseId }) });
      router.push(`/learn/${courseId}`);
    } finally {
      setEnrolling(false);
    }
  };

  const handleToggleWishlist = async () => {
    if (!user) return;
    const res = await apiFetch<{ wishlisted: boolean }>('/wishlists/toggle', {
      method: 'POST',
      body: JSON.stringify({ courseId }),
    });
    setWishlisted(res.wishlisted);
  };

  const handleSubmitRating = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const created = await apiFetch('/ratings', {
      method: 'POST',
      body: JSON.stringify({ courseId, stars, comment }),
    });
    setRatings((prev) => [created, ...prev]);
    setComment('');
  };

  if (!course) {
    return <div className="h-96 animate-pulse rounded-3xl bg-slate-200" />;
  }

  const completedIds = new Set(
    (enrollment?.progress || []).filter((p: any) => p.completed).map((p: any) => p.lessonId),
  );

  return (
    <div className="space-y-10">
      {/* Header Banner */}
      <div className="grid grid-cols-1 gap-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
              {course.level}
            </span>
            <span className="flex items-center gap-1 text-xs font-semibold text-amber-600">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
              {course.avgRating} ({ratings.length} reviews)
            </span>
            <span className="text-xs text-slate-500">Instructor: {course.authorName}</span>
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">{course.title}</h1>
          {course.subtitle && <p className="text-base text-slate-600">{course.subtitle}</p>}
          <p className="text-sm leading-relaxed text-slate-600">{course.desc}</p>

          <div className="flex flex-wrap gap-2">
            {course.skills.map((s) => (
              <span key={s} className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                {s}
              </span>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            {enrollment ? (
              <Link
                href={`/learn/${course.id}`}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow hover:bg-indigo-700"
              >
                <PlayCircle className="h-4 w-4" />
                {enrollment.status === 'COMPLETED' ? 'Review Course' : 'Continue Learning'}
              </Link>
            ) : (
              <button
                onClick={handleEnroll}
                disabled={enrolling || !user}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow hover:bg-indigo-700 disabled:opacity-50"
              >
                <PlayCircle className="h-4 w-4" />
                {enrolling ? 'Enrolling...' : 'Enroll Now (Free)'}
              </button>
            )}
            {user && (
              <button
                onClick={handleToggleWishlist}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Heart className={`h-4 w-4 ${wishlisted ? 'fill-rose-500 text-rose-500' : ''}`} />
                {wishlisted ? 'Wishlisted' : 'Save to Wishlist'}
              </button>
            )}
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl bg-slate-100">
          {course.thumbUrl && (
            <img src={course.thumbUrl} alt={course.title} className="h-full max-h-72 w-full object-cover" />
          )}
        </div>
      </div>

      {/* Syllabus */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900">
          Course Syllabus ({course.lessons.length} lessons{course.quiz ? ' + Final Quiz' : ''})
        </h2>
        <div className="mt-4 divide-y divide-slate-100">
          {course.lessons.map((lesson) => {
            const done = completedIds.has(lesson.id);
            return (
              <Link
                key={lesson.id}
                href={`/learn/${course.id}?lesson=${lesson.id}`}
                className="flex items-center justify-between py-3 hover:bg-slate-50 px-2 rounded-lg transition"
              >
                <div className="flex items-center gap-3">
                  {done ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                  ) : (
                    <PlayCircle className="h-5 w-5 text-indigo-500" />
                  )}
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {lesson.order}. {lesson.title}
                    </p>
                    <p className="text-xs text-slate-500">Video + Interactive Markdown Notes</p>
                  </div>
                </div>
                <span className="flex items-center gap-1 text-xs text-slate-500">
                  <Clock className="h-3.5 w-3.5" />
                  {Math.ceil(lesson.durationS / 60)} min
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Slot 2: Similar Courses */}
      <section>
        <h2 className="mb-4 text-xl font-bold text-slate-900">Because You Viewed This Course (Similar Courses)</h2>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {similar.map((c) => (
            <CourseCard key={c.id} course={c} fromReco reason="Similar content & peer path" />
          ))}
        </div>
      </section>

      {/* Ratings & Reviews */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900">Student Reviews</h2>
        {user && (
          <form onSubmit={handleSubmitRating} className="mt-4 flex flex-col gap-3 rounded-xl bg-slate-50 p-4 sm:flex-row sm:items-end">
            <div>
              <label className="block text-xs font-medium text-slate-600">Rating</label>
              <select
                value={stars}
                onChange={(e) => setStars(Number(e.target.value))}
                className="mt-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n} Stars
                  </option>
                ))}
              </select>
            </div>
            <div className="flex-1">
              <label className="block text-xs font-medium text-slate-600">Review Comment</label>
              <input
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Share what you learned..."
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Post Review
            </button>
          </form>
        )}

        <div className="mt-4 space-y-3">
          {ratings.length === 0 ? (
            <p className="text-sm text-slate-500">No reviews yet. Be the first to rate this course!</p>
          ) : (
            ratings.map((r) => (
              <div key={r.id} className="rounded-xl border border-slate-100 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-900">{r.userName || 'Learner'}</span>
                  <span className="flex items-center gap-1 text-xs font-bold text-amber-600">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    {r.stars}/5
                  </span>
                </div>
                {r.comment && <p className="mt-1 text-sm text-slate-600">{r.comment}</p>}
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
