export interface Lesson {
  id: string;
  courseId: string;
  title: string;
  videoUrl?: string | null;
  contentMd: string;
  order: number;
  durationS: number;
}

export interface Quiz {
  id: string;
  courseId: string;
  title: string;
  passPct: number;
  items: Array<{ q: string; options: string[] }>;
}

export interface Course {
  id: string;
  title: string;
  subtitle?: string | null;
  desc: string;
  level: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
  skills: string[];
  tags: string[];
  thumbUrl?: string | null;
  authorName?: string;
  avgRating?: number;
  ratingCount?: number;
  enrollmentCount?: number;
  lessons: Lesson[];
  quiz?: Quiz | null;
}

export interface User {
  id: string;
  email: string;
  name: string;
  role: 'STUDENT' | 'INSTRUCTOR' | 'ADMIN';
  targetRole?: string | null;
  targetSkills: string[];
}

export async function apiFetch<T = any>(path: string, init: RequestInit = {}): Promise<T> {
  const token = typeof window !== 'undefined' ? localStorage.getItem('lms_token') : null;
  const headers = new Headers(init.headers || {});
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  const res = await fetch(`/api${path}`, { ...init, headers });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `API error ${res.status}`);
  }
  const ct = res.headers.get('content-type') || '';
  if (ct.includes('application/json')) return res.json();
  return (await res.text()) as unknown as T;
}

export async function trackInteraction(courseId: string, event: string, meta?: Record<string, any>) {
  const token = typeof window !== 'undefined' ? localStorage.getItem('lms_token') : null;
  if (!token) return;
  try {
    await apiFetch('/interactions', {
      method: 'POST',
      body: JSON.stringify({ courseId, event, meta }),
    });
  } catch {
    // Non-blocking analytics call
  }
}
