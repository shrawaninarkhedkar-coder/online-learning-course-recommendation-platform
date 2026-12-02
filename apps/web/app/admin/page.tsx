'use client';

import React, { useEffect, useState } from 'react';
import { BarChart3, PlusCircle, RefreshCw } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { apiFetch } from '@/lib/api';

export default function AdminPage() {
  const { user } = useAuth();
  const [analytics, setAnalytics] = useState<any>(null);
  const [syncMsg, setSyncMsg] = useState('');
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [desc, setDesc] = useState('');
  const [level, setLevel] = useState<'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED'>('INTERMEDIATE');
  const [skillsText, setSkillsText] = useState('Python, FastAPI');
  const [createdMsg, setCreatedMsg] = useState('');

  const loadAnalytics = () => {
    apiFetch('/analytics/summary').then(setAnalytics).catch(() => undefined);
  };

  useEffect(() => {
    loadAnalytics();
  }, []);

  const handleSyncReco = async () => {
    setSyncMsg('Syncing...');
    try {
      const res = await apiFetch<any>('/interactions/sync-reco', { method: 'POST' });
      setSyncMsg(res.ok ? `Synced ${res.courses} courses & ${res.events} events` : `Skipped (${res.reason || res.status})`);
    } catch (err) {
      setSyncMsg((err as Error).message);
    }
  };

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatedMsg('');
    try {
      const skills = skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const course = await apiFetch<any>('/courses', {
        method: 'POST',
        body: JSON.stringify({
          title,
          subtitle,
          desc,
          level,
          skills,
          tags: skills.map((s) => s.toLowerCase()),
          lessons: [
            {
              title: 'Introduction & Architecture Overview',
              contentMd: `# ${title}\n\nWelcome to the course!`,
              durationS: 300,
            },
          ],
        }),
      });
      setCreatedMsg(`Created "${course.title}" and indexed in search!`);
      setTitle('');
      setSubtitle('');
      setDesc('');
      loadAnalytics();
    } catch (err) {
      setCreatedMsg((err as Error).message);
    }
  };

  const kpis = analytics?.kpis;

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
            <BarChart3 className="h-6 w-6 text-indigo-600" />
            Platform Analytics & Instructor Studio
          </h1>
          <p className="text-xs text-slate-500">
            Live funnel KPIs, recommender ETL synchronization, and course authoring.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {syncMsg && <span className="text-xs font-medium text-indigo-700">{syncMsg}</span>}
          <button
            onClick={handleSyncReco}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <RefreshCw className="h-4 w-4" />
            Sync Recommender ETL
          </button>
        </div>
      </div>

      {/* KPI Grid */}
      {kpis && (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium text-slate-500">Enroll Conversion</p>
            <p className="mt-1 text-2xl font-extrabold text-indigo-600">{kpis.enrollConversionPct}%</p>
            <p className="mt-1 text-[11px] text-slate-400">{kpis.totalEnrollments} total enrollments</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium text-slate-500">Lesson Completion</p>
            <p className="mt-1 text-2xl font-extrabold text-emerald-600">{kpis.lessonCompletionPct}%</p>
            <p className="mt-1 text-[11px] text-slate-400">Across active & completed paths</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium text-slate-500">Quiz Pass Rate</p>
            <p className="mt-1 text-2xl font-extrabold text-amber-600">{kpis.quizPassRatePct}%</p>
            <p className="mt-1 text-[11px] text-slate-400">70%+ mastery threshold</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium text-slate-500">Recommendation CTR</p>
            <p className="mt-1 text-2xl font-extrabold text-violet-600">{kpis.recommendationCtrPct}%</p>
            <p className="mt-1 text-[11px] text-slate-400">{kpis.totalInteractions} tracked events</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Top Courses Table */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">Top Enrolled Courses</h2>
          <div className="mt-4 space-y-3">
            {(analytics?.topCourses || []).map((c: any) => (
              <div key={c.id} className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{c.title}</p>
                  <p className="text-xs text-slate-500">{c.level} &bull; {c.avgRating} ★</p>
                </div>
                <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-bold text-indigo-700">
                  {c.enrollments} learners
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Instructor Course Builder */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <PlusCircle className="h-5 w-5 text-indigo-600" />
            Publish New Course
          </h2>
          {user?.role !== 'INSTRUCTOR' && user?.role !== 'ADMIN' ? (
            <div className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
              Switch to the <strong>Instructor</strong> or <strong>Admin</strong> demo account from the top-right user menu to publish courses.
            </div>
          ) : (
            <form onSubmit={handleCreateCourse} className="mt-4 space-y-3">
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Course Title"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="Subtitle"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <textarea
                required
                rows={3}
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                placeholder="Course description..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={level}
                  onChange={(e) => setLevel(e.target.value as any)}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="BEGINNER">BEGINNER</option>
                  <option value="INTERMEDIATE">INTERMEDIATE</option>
                  <option value="ADVANCED">ADVANCED</option>
                </select>
                <input
                  value={skillsText}
                  onChange={(e) => setSkillsText(e.target.value)}
                  placeholder="Skills (comma-separated)"
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              {createdMsg && <p className="text-xs font-semibold text-emerald-700">{createdMsg}</p>}
              <button
                type="submit"
                className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Create & Index Course
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
