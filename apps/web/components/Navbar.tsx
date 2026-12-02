'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Award, BarChart3, Compass, GraduationCap, LogIn, LogOut, Search, Sparkles, User as UserIcon } from 'lucide-react';
import { useAuth } from './AuthProvider';

export function Navbar() {
  const pathname = usePathname();
  const { user, login, register, logout } = useAuth();
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('student@lms.dev');
  const [password, setPassword] = useState('password123');
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  const navItems = [
    { href: '/', label: 'For You', icon: Sparkles },
    { href: '/catalog', label: 'Catalog', icon: Search },
    { href: '/goals', label: 'Skill-Gap Planner', icon: Compass },
    { href: '/profile', label: 'My Learning', icon: Award },
    { href: '/admin', label: 'Studio & Analytics', icon: BarChart3 },
  ];

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register(email, password, name);
      }
      setShowAuthModal(false);
    } catch (err) {
      setError((err as Error).message || 'Authentication failed');
    }
  };

  const quickSwitch = async (demoEmail: string) => {
    setError('');
    try {
      await login(demoEmail, 'password123');
      setShowAuthModal(false);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-8">
            <Link href="/" className="flex items-center gap-2 font-bold text-slate-900">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
                <GraduationCap className="h-5 w-5" />
              </div>
              <span className="text-lg tracking-tight">SkillPath LMS</span>
            </Link>
            <nav className="hidden items-center gap-1 md:flex">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                      active
                        ? 'bg-indigo-50 text-indigo-700'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            {user ? (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowAuthModal(true)}
                  className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  <UserIcon className="h-4 w-4 text-indigo-600" />
                  <span>{user.name}</span>
                  <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                    {user.role}
                  </span>
                </button>
                <button
                  onClick={logout}
                  title="Sign out"
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => setShowAuthModal(true)}
                className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                <LogIn className="h-4 w-4" />
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      {showAuthModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {mode === 'login' ? 'Sign In or Switch Demo Role' : 'Create Learner Account'}
              </h2>
              <button
                onClick={() => setShowAuthModal(false)}
                className="text-sm text-slate-500 hover:text-slate-800"
              >
                Close
              </button>
            </div>

            <div className="mt-4 rounded-xl bg-slate-50 p-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Quick Demo Accounts (password123)
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => quickSwitch('student@lms.dev')}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-indigo-400 hover:text-indigo-700"
                >
                  Student (Aarav)
                </button>
                <button
                  type="button"
                  onClick={() => quickSwitch('instructor@lms.dev')}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-indigo-400 hover:text-indigo-700"
                >
                  Instructor (Dr. Maya)
                </button>
                <button
                  type="button"
                  onClick={() => quickSwitch('admin@lms.dev')}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-indigo-400 hover:text-indigo-700"
                >
                  Admin (Elena)
                </button>
              </div>
            </div>

            <form onSubmit={handleAuth} className="mt-4 space-y-3">
              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-medium text-slate-600">Full Name</label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    placeholder="Jordan Lee"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-600">Email</label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600">Password</label>
                <input
                  required
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              {error && <p className="text-xs text-red-600">{error}</p>}
              <button
                type="submit"
                className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                {mode === 'login' ? 'Sign In' : 'Create Account'}
              </button>
            </form>

            <p className="mt-4 text-center text-xs text-slate-500">
              {mode === 'login' ? (
                <>
                  New to SkillPath?{' '}
                  <button onClick={() => setMode('register')} className="font-semibold text-indigo-600">
                    Register
                  </button>
                </>
              ) : (
                <>
                  Already registered?{' '}
                  <button onClick={() => setMode('login')} className="font-semibold text-indigo-600">
                    Sign In
                  </button>
                </>
              )}
            </p>
          </div>
        </div>
      )}
    </>
  );
}
