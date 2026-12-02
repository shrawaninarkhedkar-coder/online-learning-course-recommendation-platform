'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, Compass, Sparkles, Target } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { CourseCard } from '@/components/CourseCard';
import { apiFetch, Course } from '@/lib/api';

const CAREER_PATHS: Record<string, string[]> = {
  'Full-Stack AI Engineer': ['TypeScript', 'React', 'Next.js', 'NestJS', 'PostgreSQL', 'Python', 'Machine Learning', 'FastAPI', 'Docker'],
  'ML & Recommender Systems Engineer': ['Python', 'Machine Learning', 'Deep Learning', 'NLP', 'FastAPI', 'Docker', 'SQL'],
  'Cloud & Distributed Systems Architect': ['System Design', 'PostgreSQL', 'Docker', 'Kubernetes', 'NestJS', 'TypeScript'],
};

export default function GoalsPage() {
  const { user, refreshUser } = useAuth();
  const [allSkills, setAllSkills] = useState<string[]>([]);
  const [userSkills, setUserSkills] = useState<string[]>(['TypeScript', 'React']);
  const [targetRole, setTargetRole] = useState('Full-Stack AI Engineer');
  const [targetSkills, setTargetSkills] = useState<string[]>(CAREER_PATHS['Full-Stack AI Engineer']);
  const [missingSkills, setMissingSkills] = useState<string[]>([]);
  const [recommended, setRecommended] = useState<Course[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiFetch<string[]>('/courses/skills').then(setAllSkills).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!user) return;
    if (user.targetRole) setTargetRole(user.targetRole);
    if (user.targetSkills?.length) setTargetSkills(user.targetSkills);
    apiFetch<any[]>('/enrollments/my')
      .then((enrs) => {
        const learned = new Set<string>();
        enrs.forEach((e) => {
          if (e.status === 'COMPLETED' || e.progressPct > 0) {
            e.course?.skills?.forEach((s: string) => learned.add(s));
          }
        });
        if (learned.size > 0) setUserSkills(Array.from(learned));
      })
      .catch(() => undefined);
  }, [user]);

  useEffect(() => {
    apiFetch<{ missingSkills: string[]; courses: Course[] }>('/reco/skillgap', {
      method: 'POST',
      body: JSON.stringify({ user_skills: userSkills, target_skills: targetSkills, k: 8 }),
    })
      .then((res) => {
        setMissingSkills(res.missingSkills || []);
        setRecommended(res.courses || []);
      })
      .catch(() => undefined);
  }, [userSkills, targetSkills]);

  const toggleTargetSkill = (s: string) => {
    setTargetSkills((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));
  };

  const applyPreset = (role: string) => {
    setTargetRole(role);
    setTargetSkills(CAREER_PATHS[role] || []);
  };

  const saveGoals = async () => {
    if (!user) return;
    setSaving(true);
    try {
      await apiFetch('/auth/goals', {
        method: 'PATCH',
        body: JSON.stringify({ targetRole, targetSkills }),
      });
      await refreshUser();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-600">
              <Compass className="h-4 w-4" />
              Slot 3: Skill-Gap Recommendations
            </span>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">Career Path & Skill-Gap Planner</h1>
            <p className="text-sm text-slate-500">
              Compare your active/completed skills against a target role to discover courses covering your missing competencies.
            </p>
          </div>
          {user && (
            <button
              onClick={saveGoals}
              disabled={saving}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Target Goal'}
            </button>
          )}
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          {Object.keys(CAREER_PATHS).map((role) => (
            <button
              key={role}
              onClick={() => applyPreset(role)}
              className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                targetRole === role
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {role}
            </button>
          ))}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-xl bg-emerald-50/70 p-4 border border-emerald-100">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-emerald-900">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Your Current Skills ({userSkills.length})
            </h2>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {userSkills.map((s) => (
                <span key={s} className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-emerald-700 shadow-sm">
                  {s}
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-xl bg-amber-50/70 p-4 border border-amber-100">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-amber-900">
              <Target className="h-4 w-4 text-amber-600" />
              Missing Target Skills ({missingSkills.length})
            </h2>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {missingSkills.length === 0 ? (
                <span className="text-xs text-amber-800">You cover every skill in this target path!</span>
              ) : (
                missingSkills.map((s) => (
                  <span key={s} className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-amber-700 shadow-sm">
                    {s}
                  </span>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="mt-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Customize Target Skills</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {allSkills.map((s) => {
              const selected = targetSkills.includes(s);
              return (
                <button
                  key={s}
                  onClick={() => toggleTargetSkill(s)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    selected ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {s}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <section>
        <h2 className="mb-4 flex items-center gap-2 text-xl font-bold text-slate-900">
          <Sparkles className="h-5 w-5 text-indigo-600" />
          Recommended Courses to Close Your Skill Gap
        </h2>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {recommended.map((c) => {
            const covers = c.skills.filter((s) => missingSkills.includes(s));
            return (
              <CourseCard
                key={c.id}
                course={c}
                fromReco
                reason={covers.length ? `Covers: ${covers.slice(0, 2).join(', ')}` : 'Skill-gap match'}
              />
            );
          })}
        </div>
      </section>
    </div>
  );
}
