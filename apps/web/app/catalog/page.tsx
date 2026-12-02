'use client';

import React, { useEffect, useState } from 'react';
import { Filter, Search } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { CourseCard } from '@/components/CourseCard';
import { apiFetch, Course } from '@/lib/api';

export default function CatalogPage() {
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const [level, setLevel] = useState('');
  const [skill, setSkill] = useState('');
  const [minRating, setMinRating] = useState('');
  const [skills, setSkills] = useState<string[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [engine, setEngine] = useState('');
  const [wishlistIds, setWishlistIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<string[]>('/courses/skills').then(setSkills).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!user) return;
    apiFetch<Course[]>('/wishlists')
      .then((list) => setWishlistIds(new Set(list.map((c) => c.id))))
      .catch(() => undefined);
  }, [user]);

  useEffect(() => {
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (query) params.set('q', query);
        if (level) params.set('level', level);
        if (skill) params.set('skill', skill);
        if (minRating) params.set('minRating', minRating);
        const res = await apiFetch<{ engine: string; hits: Course[] }>(`/search/courses?${params.toString()}`);
        setCourses(res.hits || []);
        setEngine(res.engine || '');
      } finally {
        setLoading(false);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [query, level, skill, minRating]);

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

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Course Catalog</h1>
            <p className="text-xs text-slate-500">
              Typo-tolerant search & faceted filtering {engine && <span className="font-mono text-indigo-600">({engine})</span>}
            </p>
          </div>
          <span className="text-sm font-semibold text-slate-600">{courses.length} results</span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-4">
          <div className="relative md:col-span-2">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Python, Next.js, TF-IDF, Docker (try typo 'Pythn')..."
              className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <select
            value={level}
            onChange={(e) => setLevel(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">All Levels</option>
            <option value="BEGINNER">Beginner</option>
            <option value="INTERMEDIATE">Intermediate</option>
            <option value="ADVANCED">Advanced</option>
          </select>
          <select
            value={minRating}
            onChange={(e) => setMinRating(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">Any Rating</option>
            <option value="4.5">4.5+ Stars</option>
            <option value="4.0">4.0+ Stars</option>
          </select>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-1.5">
          <Filter className="mr-1 h-3.5 w-3.5 text-slate-400" />
          <button
            onClick={() => setSkill('')}
            className={`rounded-full px-3 py-1 text-xs font-medium ${
              skill === '' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            All Skills
          </button>
          {skills.map((s) => (
            <button
              key={s}
              onClick={() => setSkill(skill === s ? '' : s)}
              className={`rounded-full px-3 py-1 text-xs font-medium ${
                skill === s ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-72 animate-pulse rounded-2xl bg-slate-200" />
          ))}
        </div>
      ) : courses.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
          No courses match your filters. Try clearing a filter or searching another skill.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((c) => (
            <CourseCard
              key={c.id}
              course={c}
              wishlisted={wishlistIds.has(c.id)}
              onToggleWishlist={user ? handleWishlist : undefined}
            />
          ))}
        </div>
      )}
    </div>
  );
}
