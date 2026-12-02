'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Award, BookOpen, Heart, PlayCircle } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { CourseCard } from '@/components/CourseCard';
import { apiFetch, Course } from '@/lib/api';

export default function ProfilePage() {
  const { user } = useAuth();
  const [enrollments, setEnrollments] = useState<any[]>([]);
  const [certificates, setCertificates] = useState<any[]>([]);
  const [wishlist, setWishlist] = useState<Course[]>([]);

  useEffect(() => {
    if (!user) return;
    Promise.all([
      apiFetch<any[]>('/enrollments/my'),
      apiFetch<any[]>('/enrollments/certificates'),
      apiFetch<Course[]>('/wishlists'),
    ]).then(([enrs, certs, wish]) => {
      setEnrollments(enrs);
      setCertificates(certs);
      setWishlist(wish);
    });
  }, [user]);

  if (!user) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        Please sign in using the top-right button to view your enrollments, certificates, and wishlist.
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">{user.name}&apos;s Learning Dashboard</h1>
        <p className="text-sm text-slate-500">
          {user.email} &bull; Role: <span className="font-semibold text-indigo-600">{user.role}</span>
        </p>
      </div>

      {/* Enrollments */}
      <section className="space-y-4">
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
          <BookOpen className="h-5 w-5 text-indigo-600" />
          My Enrollments ({enrollments.length})
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {enrollments.map((enr) => (
            <div key={enr.id} className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="space-y-2">
                <span
                  className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    enr.status === 'COMPLETED' ? 'bg-emerald-50 text-emerald-700' : 'bg-indigo-50 text-indigo-700'
                  }`}
                >
                  {enr.status}
                </span>
                <h3 className="text-base font-bold text-slate-900">{enr.course?.title}</h3>
                <div className="flex items-center gap-3">
                  <div className="h-2 w-36 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full bg-indigo-600" style={{ width: `${enr.progressPct}%` }} />
                  </div>
                  <span className="text-xs font-semibold text-slate-600">{enr.progressPct}%</span>
                </div>
              </div>
              <Link
                href={`/learn/${enr.courseId}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <PlayCircle className="h-4 w-4" />
                {enr.status === 'COMPLETED' ? 'Review' : 'Continue'}
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Certificates */}
      <section className="space-y-4">
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
          <Award className="h-5 w-5 text-emerald-600" />
          Earned Certificates ({certificates.length})
        </h2>
        {certificates.length === 0 ? (
          <p className="text-sm text-slate-500">Complete all lessons and pass the course quiz to earn a certificate.</p>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {certificates.map((cert) => (
              <div key={cert.id} className="rounded-2xl border-2 border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-5 shadow-sm">
                <Award className="h-8 w-8 text-emerald-600" />
                <h3 className="mt-2 font-bold text-slate-900">{cert.courseTitle}</h3>
                <p className="mt-1 text-xs text-slate-500">Issued: {new Date(cert.issuedAt).toLocaleDateString()}</p>
                <p className="mt-2 font-mono text-xs font-semibold text-emerald-700">Code: {cert.code}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Wishlist */}
      <section className="space-y-4">
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
          <Heart className="h-5 w-5 text-rose-500" />
          Saved Wishlist ({wishlist.length})
        </h2>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {wishlist.map((c) => (
            <CourseCard key={c.id} course={c} wishlisted />
          ))}
        </div>
      </section>
    </div>
  );
}
