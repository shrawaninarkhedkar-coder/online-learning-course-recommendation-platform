'use client';

import React from 'react';
import Link from 'next/link';
import { BookOpen, Heart, Star, Users } from 'lucide-react';
import { Course, trackInteraction } from '@/lib/api';

interface CourseCardProps {
  course: Course;
  reason?: string;
  wishlisted?: boolean;
  onToggleWishlist?: (courseId: string) => void;
  fromReco?: boolean;
}

const levelColors: Record<string, string> = {
  BEGINNER: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  INTERMEDIATE: 'bg-amber-50 text-amber-700 border-amber-200',
  ADVANCED: 'bg-rose-50 text-rose-700 border-rose-200',
};

export function CourseCard({ course, reason, wishlisted, onToggleWishlist, fromReco }: CourseCardProps) {
  const handleCardClick = () => {
    trackInteraction(course.id, fromReco ? 'reco_click' : 'view', reason ? { reason } : undefined);
  };

  return (
    <div className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative h-40 w-full overflow-hidden bg-slate-100">
        {course.thumbUrl ? (
          <img
            src={course.thumbUrl}
            alt={course.title}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center bg-gradient-to-br from-indigo-500 to-violet-600 text-white">
            <BookOpen className="h-10 w-10 opacity-80" />
          </div>
        )}
        <span
          className={`absolute left-3 top-3 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
            levelColors[course.level] || 'bg-slate-100 text-slate-700'
          }`}
        >
          {course.level}
        </span>
        {onToggleWishlist && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              onToggleWishlist(course.id);
            }}
            aria-label="Toggle wishlist"
            className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-slate-600 shadow hover:text-rose-600"
          >
            <Heart className={`h-4 w-4 ${wishlisted ? 'fill-rose-500 text-rose-500' : ''}`} />
          </button>
        )}
      </div>

      <Link href={`/courses/${course.id}`} onClick={handleCardClick} className="flex flex-1 flex-col p-4">
        {reason && (
          <div className="mb-2 inline-flex w-fit items-center rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700">
            {reason}
          </div>
        )}
        <h3 className="line-clamp-2 text-sm font-bold text-slate-900 group-hover:text-indigo-600">
          {course.title}
        </h3>
        <p className="mt-1 line-clamp-2 text-xs text-slate-500">{course.subtitle || course.desc}</p>

        <div className="mt-3 flex flex-wrap gap-1">
          {course.skills.slice(0, 3).map((skill) => (
            <span key={skill} className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
              {skill}
            </span>
          ))}
        </div>

        <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
          <span className="flex items-center gap-1 font-semibold text-amber-600">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            {course.avgRating ?? 4.7}
          </span>
          <span className="flex items-center gap-1">
            <Users className="h-3.5 w-3.5" />
            {course.enrollmentCount ?? 0} enrolled
          </span>
          <span>{course.lessons?.length || 0} lessons</span>
        </div>
      </Link>
    </div>
  );
}
