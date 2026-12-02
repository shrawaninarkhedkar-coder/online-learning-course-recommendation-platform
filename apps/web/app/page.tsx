'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Compass, PlayCircle, Sparkles } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { CourseCard } from '@/components/CourseCard';
import { apiFetch, Course } from '@/lib/api';

export default function HomePage() {
  const { user } = useAuth();
  const [recs, setRecs] = useState<Course[]>([]);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [recoSource, setRecoSource] = useState('hybrid');
  const [allCourses, setAllCourses] = useState<Course[]>([]);
  const [enrollments, setEnrollments] = useState<any[]>([]);
  const [wishlistIds, setWishlistIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const uid = user?.id || '';
        const [recoRes, coursesRes] = await Promise.all([
          apiFetch<{ source: string; courses: Course[]; reasons: Record<string, string> }>(
            `/reco/user?user_id=${encodeURIComponent(uid)}&k=4`,
          ),
          apiFetch<Course[]>('/courses'),
        ]);
        if (!active) return;
        setRecs(recoRes.courses || []);
        setReasons(recoRes.reasons || {});
        setRecoSource(recoRes.source || 'hybrid');
        setAllCourses(coursesRes || []);

        if (user) {
          const [myEnr, myWish] = await Promise.all([
            apiFetch<any[]>('/enrollments/my').catch(() => []),
            apiFetch<Course[]>('/wishlists').catch(() => []),
          ]);
          if (!active) return;
          setEnrollments(myEnr);
          setWishlistIds(new Set(myWish.map((c) => c.id)));
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [user]);

  const handleWishlist = async (courseId: string) => {
    if (!user) return;
    const res = await apiFetch<{ wishlisted: boolean }>('/wishlists/toggle', {
      method: 'POST',
      body: JSON.stringify({ courseId }),
    });
    setWishlistIds((prev) => {
      const next = new Set(prev);
      if (res.wishlisted) next.add(courseId);
      else next.delete(courseId);
      return next;
    });
  };

  const activeEnrollment = enrollments.find((e) => e.status === 'ACTIVE') || enrollments[0];

  return (
    <div className="space-y-10">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-700 p-8 text-white shadow-lg">
        <div className="max-w-2xl space-y-4">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur">
            <Sparkles className="h-3.5 w-3.5" />
            Hybrid CF + TF-IDF Personalization
          </span>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            {user ? `Welcome back, ${user.name}` : 'Master In-Demand Tech Skills'}
          </h1>
          <p className="text-sm text-indigo-100 sm:text-base">
            Discover courses tailored to your learning history, close role skill gaps, watch interactive lessons, and earn verified certificates.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/catalog"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-indigo-700 shadow hover:bg-indigo-50"
            >
              Browse Catalog
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/goals"
              className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/20"
            >
              <Compass className="h-4 w-4" />
              Skill-Gap Planner
            </Link>
          </div>
        </div>
      </section>

      {/* Resume Active Course */}
      {activeEnrollment?.course && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">Continue Learning</p>
              <h2 className="mt-1 text-lg font-bold text-slate-900">{activeEnrollment.course.title}</h2>
              <div className="mt-2 flex items-center gap-3">
                <div className="h-2 w-48 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-indigo-600"
                    style={{ width: `${activeEnrollment.progressPct}%` }}
                  />
                </div>
                <span className="text-xs font-semibold text-slate-600">{activeEnrollment.progressPct}% complete</span>
              </div>
            </div>
            <Link
              href={`/learn/${activeEnrollment.course.id}`}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              <PlayCircle className="h-4 w-4" />
              Resume Lesson
            </Link>
          </div>
        </section>
      )}

      {/* Slot 1: Personalized Recommendations */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Recommended for You</h2>
            <p className="text-xs text-slate-500">
              Engine: <span className="font-mono font-semibold text-indigo-600">{recoSource}</span> — combining TF-IDF content similarity & peer co-occurrence
            </p>
          </div>
          <Link href="/goals" className="text-sm font-semibold text-indigo-600 hover:underline">
            Explore Skill Gaps &rarr;
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-72 animate-pulse rounded-2xl bg-slate-200" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {recs.map((course) => (
              <CourseCard
                key={course.id}
                course={course}
                reason={reasons[course.id]}
                fromReco
                wishlisted={wishlistIds.has(course.id)}
                onToggleWishlist={user ? handleWishlist : undefined}
              />
            ))}
          </div>
        )}
      </section>

      {/* Popular Catalog Preview */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold text-slate-900">Featured Courses</h2>
          <Link href="/catalog" className="text-sm font-semibold text-indigo-600 hover:underline">
            View all {allCourses.length} courses &rarr;
          </Link>
        </div>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {allCourses.slice(0, 4).map((course) => (
            <CourseCard
              key={course.id}
              course={course}
              wishlisted={wishlistIds.has(course.id)}
              onToggleWishlist={user ? handleWishlist : undefined}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
