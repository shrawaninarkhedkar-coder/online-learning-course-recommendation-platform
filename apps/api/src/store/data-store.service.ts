import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  CertificateRecord,
  CourseRecord,
  EnrollmentRecord,
  InteractionRecord,
  LessonRecord,
  LevelType,
  QuizAttemptRecord,
  QuizRecord,
  RatingRecord,
  RoleType,
  UserRecord,
  WishlistRecord,
} from './types';

interface DemoDataset {
  users: UserRecord[];
  skills: string[];
  courses: CourseRecord[];
  enrollments: EnrollmentRecord[];
  ratings: RatingRecord[];
  wishlists: WishlistRecord[];
  interactions: InteractionRecord[];
  quizAttempts: QuizAttemptRecord[];
  certificates: CertificateRecord[];
}

@Injectable()
export class DataStoreService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DataStoreService.name);
  private prisma: PrismaClient | null = null;
  private usePrisma = false;
  private data: DemoDataset = {
    users: [],
    skills: [],
    courses: [],
    enrollments: [],
    ratings: [],
    wishlists: [],
    interactions: [],
    quizAttempts: [],
    certificates: [],
  };

  async onModuleInit() {
    const forceDemo = process.env.DEMO_MODE === 'true';
    if (!forceDemo && process.env.DATABASE_URL) {
      try {
        const client = new PrismaClient();
        await client.$connect();
        this.prisma = client;
        this.usePrisma = true;
        this.logger.log('Connected to PostgreSQL via Prisma');
        return;
      } catch (err) {
        this.logger.warn(`PostgreSQL unavailable (${(err as Error).message}); switching to seeded local store`);
      }
    }
    this.loadSeedData();
  }

  async onModuleDestroy() {
    if (this.prisma) {
      await this.prisma.$disconnect();
    }
  }

  public loadSeedData() {
    const candidates = [
      path.resolve(process.cwd(), '../../infra/seed-data.json'),
      path.resolve(process.cwd(), 'infra/seed-data.json'),
      path.resolve(__dirname, '../../../../infra/seed-data.json'),
    ];
    const seedFile = candidates.find((p) => fs.existsSync(p));
    if (!seedFile) {
      this.logger.warn('seed-data.json not found, starting with empty store');
      return;
    }

    const raw = JSON.parse(fs.readFileSync(seedFile, 'utf-8'));
    this.data = {
      users: (raw.users || []).map((u: any) => ({
        ...u,
        password: u.password.startsWith('$2') ? u.password : bcrypt.hashSync(u.password, 8),
        targetSkills: u.targetSkills || [],
        createdAt: u.createdAt || new Date().toISOString(),
      })),
      skills: raw.skills || [],
      courses: (raw.courses || []).map((c: any) => ({
        id: c.id,
        title: c.title,
        subtitle: c.subtitle || null,
        desc: c.desc,
        level: c.level,
        skills: c.skills || [],
        tags: c.tags || [],
        thumbUrl: c.thumbUrl || null,
        authorId: c.authorId,
        createdAt: c.createdAt || new Date().toISOString(),
        lessons: (c.lessons || []).map((l: any) => ({ ...l, courseId: c.id })),
        quiz: c.quiz ? { ...c.quiz, courseId: c.id } : null,
      })),
      enrollments: (raw.enrollments || []).map((e: any) => ({
        ...e,
        progress: (e.progress || []).map((p: any) => ({ ...p, enrollmentId: e.id })),
      })),
      ratings: raw.ratings || [],
      wishlists: raw.wishlists || [],
      interactions: raw.interactions || [],
      quizAttempts: raw.quizAttempts || [],
      certificates: raw.certificates || [],
    };
    this.logger.log(`Loaded seeded local store (${this.data.courses.length} courses, ${this.data.users.length} users)`);
  }

  private cuid(prefix: string) {
    return `${prefix}-${crypto.randomBytes(5).toString('hex')}`;
  }

  isUsingPrisma() {
    return this.usePrisma;
  }

  // ---- Users & Auth ----
  async findUserByEmail(email: string): Promise<UserRecord | null> {
    if (this.usePrisma && this.prisma) {
      const u = await this.prisma.user.findUnique({ where: { email } });
      if (!u) return null;
      return {
        id: u.id,
        email: u.email,
        password: u.password,
        name: u.name || u.email.split('@')[0],
        role: u.role as RoleType,
        targetRole: u.targetRole,
        targetSkills: u.targetSkills,
        createdAt: u.createdAt.toISOString(),
      };
    }
    return this.data.users.find((u) => u.email.toLowerCase() === email.toLowerCase()) || null;
  }

  async findUserById(id: string): Promise<UserRecord | null> {
    if (this.usePrisma && this.prisma) {
      const u = await this.prisma.user.findUnique({ where: { id } });
      if (!u) return null;
      return {
        id: u.id,
        email: u.email,
        password: u.password,
        name: u.name || u.email.split('@')[0],
        role: u.role as RoleType,
        targetRole: u.targetRole,
        targetSkills: u.targetSkills,
        createdAt: u.createdAt.toISOString(),
      };
    }
    return this.data.users.find((u) => u.id === id) || null;
  }

  async createUser(input: { email: string; passwordHash: string; name: string; role?: RoleType }): Promise<UserRecord> {
    if (this.usePrisma && this.prisma) {
      const u = await this.prisma.user.create({
        data: {
          email: input.email,
          password: input.passwordHash,
          name: input.name,
          role: (input.role || 'STUDENT') as any,
          targetRole: 'Full-Stack Engineer',
          targetSkills: ['TypeScript', 'React', 'PostgreSQL', 'Docker'],
        },
      });
      return {
        id: u.id,
        email: u.email,
        password: u.password,
        name: u.name || input.name,
        role: u.role as RoleType,
        targetRole: u.targetRole,
        targetSkills: u.targetSkills,
        createdAt: u.createdAt.toISOString(),
      };
    }
    const created: UserRecord = {
      id: this.cuid('u'),
      email: input.email,
      password: input.passwordHash,
      name: input.name,
      role: input.role || 'STUDENT',
      targetRole: 'Full-Stack Engineer',
      targetSkills: ['TypeScript', 'React', 'PostgreSQL', 'Docker'],
      createdAt: new Date().toISOString(),
    };
    this.data.users.push(created);
    return created;
  }

  async updateUserGoals(userId: string, targetRole: string, targetSkills: string[]) {
    if (this.usePrisma && this.prisma) {
      const u = await this.prisma.user.update({
        where: { id: userId },
        data: { targetRole, targetSkills },
      });
      return { targetRole: u.targetRole, targetSkills: u.targetSkills };
    }
    const user = this.data.users.find((u) => u.id === userId);
    if (user) {
      user.targetRole = targetRole;
      user.targetSkills = targetSkills;
    }
    return { targetRole, targetSkills };
  }

  // ---- Courses & Skills ----
  private enrichCourse(c: CourseRecord): CourseRecord {
    const author = this.data.users.find((u) => u.id === c.authorId);
    const ratings = this.data.ratings.filter((r) => r.courseId === c.id);
    const avg = ratings.length ? Number((ratings.reduce((a, b) => a + b.stars, 0) / ratings.length).toFixed(1)) : 4.6;
    const enrollmentCount = this.data.enrollments.filter((e) => e.courseId === c.id).length;
    return {
      ...c,
      authorName: c.authorName || author?.name || 'Instructor',
      avgRating: avg,
      ratingCount: ratings.length,
      enrollmentCount,
      lessons: [...c.lessons].sort((a, b) => a.order - b.order),
    };
  }

  async listCourses(): Promise<CourseRecord[]> {
    if (this.usePrisma && this.prisma) {
      const rows = await this.prisma.course.findMany({
        include: {
          skills: true,
          lessons: { orderBy: { order: 'asc' } },
          quizzes: true,
          ratings: true,
          author: { select: { name: true } },
          _count: { select: { enrollments: true } },
        },
        orderBy: { createdAt: 'desc' },
      });
      return rows.map((c) => {
        const avg = c.ratings.length
          ? Number((c.ratings.reduce((a, b) => a + b.stars, 0) / c.ratings.length).toFixed(1))
          : 4.6;
        return {
          id: c.id,
          title: c.title,
          subtitle: c.subtitle,
          desc: c.desc,
          level: c.level as LevelType,
          skills: c.skills.map((s) => s.name),
          tags: c.tags,
          thumbUrl: c.thumbUrl,
          authorId: c.authorId,
          authorName: c.author?.name || 'Instructor',
          createdAt: c.createdAt.toISOString(),
          lessons: c.lessons.map((l) => ({
            id: l.id,
            courseId: l.courseId,
            title: l.title,
            videoUrl: l.videoUrl,
            contentMd: l.contentMd,
            order: l.order,
            durationS: l.durationS,
          })),
          quiz: c.quizzes[0]
            ? {
                id: c.quizzes[0].id,
                courseId: c.id,
                lessonId: c.quizzes[0].lessonId,
                title: c.quizzes[0].title,
                passPct: c.quizzes[0].passPct,
                items: c.quizzes[0].items as any,
              }
            : null,
          avgRating: avg,
          ratingCount: c.ratings.length,
          enrollmentCount: c._count.enrollments,
        };
      });
    }
    return this.data.courses.map((c) => this.enrichCourse(c));
  }

  async getCourseById(id: string): Promise<CourseRecord | null> {
    const all = await this.listCourses();
    return all.find((c) => c.id === id) || null;
  }

  async listSkills(): Promise<string[]> {
    if (this.usePrisma && this.prisma) {
      const skills = await this.prisma.skill.findMany({ orderBy: { name: 'asc' } });
      return skills.map((s) => s.name);
    }
    const set = new Set(this.data.skills);
    this.data.courses.forEach((c) => c.skills.forEach((s) => set.add(s)));
    return Array.from(set).sort();
  }

  async createCourse(input: {
    title: string;
    subtitle?: string;
    desc: string;
    level: LevelType;
    skills: string[];
    tags: string[];
    thumbUrl?: string;
    authorId: string;
    lessons?: Array<{ title: string; videoUrl?: string; contentMd: string; durationS: number }>;
  }): Promise<CourseRecord> {
    if (this.usePrisma && this.prisma) {
      for (const s of input.skills) {
        await this.prisma.skill.upsert({ where: { name: s }, update: {}, create: { name: s } });
      }
      const created = await this.prisma.course.create({
        data: {
          title: input.title,
          subtitle: input.subtitle,
          desc: input.desc,
          level: input.level as any,
          tags: input.tags,
          thumbUrl:
            input.thumbUrl ||
            'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=800&q=80',
          authorId: input.authorId,
          skills: { connect: input.skills.map((name) => ({ name })) },
          lessons: {
            create: (input.lessons || []).map((l, idx) => ({
              title: l.title,
              videoUrl: l.videoUrl,
              contentMd: l.contentMd,
              order: idx + 1,
              durationS: l.durationS || 300,
            })),
          },
        },
      });
      return (await this.getCourseById(created.id))!;
    }

    const id = this.cuid('c');
    const lessons: LessonRecord[] = (input.lessons || []).map((l, idx) => ({
      id: this.cuid('l'),
      courseId: id,
      title: l.title,
      videoUrl: l.videoUrl || 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
      contentMd: l.contentMd,
      order: idx + 1,
      durationS: l.durationS || 300,
    }));
    const course: CourseRecord = {
      id,
      title: input.title,
      subtitle: input.subtitle || null,
      desc: input.desc,
      level: input.level,
      skills: input.skills,
      tags: input.tags,
      thumbUrl:
        input.thumbUrl ||
        'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=800&q=80',
      authorId: input.authorId,
      createdAt: new Date().toISOString(),
      lessons,
      quiz: null,
    };
    input.skills.forEach((s) => {
      if (!this.data.skills.includes(s)) this.data.skills.push(s);
    });
    this.data.courses.unshift(course);
    return this.enrichCourse(course);
  }

  async addLesson(
    courseId: string,
    input: { title: string; videoUrl?: string; contentMd: string; durationS: number },
  ): Promise<LessonRecord | null> {
    if (this.usePrisma && this.prisma) {
      const count = await this.prisma.lesson.count({ where: { courseId } });
      const l = await this.prisma.lesson.create({
        data: {
          courseId,
          title: input.title,
          videoUrl: input.videoUrl,
          contentMd: input.contentMd,
          order: count + 1,
          durationS: input.durationS || 300,
        },
      });
      return l;
    }
    const course = this.data.courses.find((c) => c.id === courseId);
    if (!course) return null;
    const lesson: LessonRecord = {
      id: this.cuid('l'),
      courseId,
      title: input.title,
      videoUrl: input.videoUrl || null,
      contentMd: input.contentMd,
      order: course.lessons.length + 1,
      durationS: input.durationS || 300,
    };
    course.lessons.push(lesson);
    return lesson;
  }

  // ---- Enrollments, Progress, Quizzes & Certificates ----
  async getUserEnrollments(userId: string): Promise<EnrollmentRecord[]> {
    if (this.usePrisma && this.prisma) {
      const rows = await this.prisma.enrollment.findMany({
        where: { userId },
        include: { progress: true },
        orderBy: { startedAt: 'desc' },
      });
      return rows.map((e) => ({
        id: e.id,
        userId: e.userId,
        courseId: e.courseId,
        status: e.status as any,
        startedAt: e.startedAt.toISOString(),
        completedAt: e.completedAt?.toISOString() || null,
        progress: e.progress.map((p) => ({
          id: p.id,
          enrollmentId: p.enrollmentId,
          lessonId: p.lessonId,
          completed: p.completed,
          secondsWatched: p.secondsWatched,
          updatedAt: p.updatedAt.toISOString(),
        })),
      }));
    }
    return this.data.enrollments.filter((e) => e.userId === userId);
  }

  async enrollUser(userId: string, courseId: string): Promise<EnrollmentRecord> {
    if (this.usePrisma && this.prisma) {
      const existing = await this.prisma.enrollment.findUnique({
        where: { userId_courseId: { userId, courseId } },
        include: { progress: true },
      });
      if (existing) {
        return {
          id: existing.id,
          userId: existing.userId,
          courseId: existing.courseId,
          status: existing.status as any,
          startedAt: existing.startedAt.toISOString(),
          completedAt: existing.completedAt?.toISOString() || null,
          progress: existing.progress.map((p) => ({
            id: p.id,
            enrollmentId: p.enrollmentId,
            lessonId: p.lessonId,
            completed: p.completed,
            secondsWatched: p.secondsWatched,
            updatedAt: p.updatedAt.toISOString(),
          })),
        };
      }
      const created = await this.prisma.enrollment.create({
        data: { userId, courseId },
        include: { progress: true },
      });
      await this.recordInteraction(userId, courseId, 'enroll');
      return {
        id: created.id,
        userId: created.userId,
        courseId: created.courseId,
        status: created.status as any,
        startedAt: created.startedAt.toISOString(),
        completedAt: null,
        progress: [],
      };
    }

    let existing = this.data.enrollments.find((e) => e.userId === userId && e.courseId === courseId);
    if (!existing) {
      existing = {
        id: this.cuid('enr'),
        userId,
        courseId,
        status: 'ACTIVE',
        startedAt: new Date().toISOString(),
        completedAt: null,
        progress: [],
      };
      this.data.enrollments.push(existing);
      await this.recordInteraction(userId, courseId, 'enroll');
    }
    return existing;
  }

  async updateProgress(
    userId: string,
    courseId: string,
    lessonId: string,
    secondsWatched: number,
    forceComplete?: boolean,
  ) {
    const course = await this.getCourseById(courseId);
    if (!course) return null;
    const lesson = course.lessons.find((l) => l.id === lessonId);
    if (!lesson) return null;

    const enrollment = await this.enrollUser(userId, courseId);
    const pct = lesson.durationS > 0 ? secondsWatched / lesson.durationS : 1;
    const completed = Boolean(forceComplete || pct >= 0.9);

    if (this.usePrisma && this.prisma) {
      const existing = await this.prisma.progress.findUnique({
        where: { enrollmentId_lessonId: { enrollmentId: enrollment.id, lessonId } },
      });
      const updated = await this.prisma.progress.upsert({
        where: { enrollmentId_lessonId: { enrollmentId: enrollment.id, lessonId } },
        update: {
          secondsWatched: Math.max(existing?.secondsWatched || 0, secondsWatched),
          completed: Boolean(existing?.completed || completed),
        },
        create: { enrollmentId: enrollment.id, lessonId, secondsWatched, completed },
      });
      await this.recordInteraction(userId, courseId, completed ? 'finish_lesson' : 'start_lesson', { lessonId });
      const certificate = await this.checkAndCompleteEnrollment(userId, course);
      return { progress: updated, certificate };
    }

    let prog = enrollment.progress.find((p) => p.lessonId === lessonId);
    if (!prog) {
      prog = {
        id: this.cuid('prog'),
        enrollmentId: enrollment.id,
        lessonId,
        completed,
        secondsWatched,
        updatedAt: new Date().toISOString(),
      };
      enrollment.progress.push(prog);
    } else {
      prog.secondsWatched = Math.max(prog.secondsWatched, secondsWatched);
      prog.completed = prog.completed || completed;
      prog.updatedAt = new Date().toISOString();
    }
    await this.recordInteraction(userId, courseId, prog.completed ? 'finish_lesson' : 'start_lesson', { lessonId });
    const certificate = await this.checkAndCompleteEnrollment(userId, course);
    return { progress: prog, certificate };
  }

  private async checkAndCompleteEnrollment(
    userId: string,
    course: CourseRecord,
  ): Promise<CertificateRecord | null> {
    const enrollments = await this.getUserEnrollments(userId);
    const enrollment = enrollments.find((e) => e.courseId === course.id);
    if (!enrollment) return null;

    const completedLessons = new Set(enrollment.progress.filter((p) => p.completed).map((p) => p.lessonId));
    const allLessonsDone = course.lessons.length > 0 && course.lessons.every((l) => completedLessons.has(l.id));
    if (!allLessonsDone) return null;

    // If course has a quiz, check if user passed it
    if (course.quiz) {
      const passedQuiz = await this.hasPassedQuiz(userId, course.quiz.id);
      if (!passedQuiz) return null;
    }

    if (this.usePrisma && this.prisma) {
      await this.prisma.enrollment.update({
        where: { id: enrollment.id },
        data: { status: 'COMPLETED', completedAt: new Date() },
      });
      const existingCert = await this.prisma.certificate.findUnique({
        where: { userId_courseId: { userId, courseId: course.id } },
      });
      if (existingCert) {
        return { ...existingCert, issuedAt: existingCert.issuedAt.toISOString() };
      }
      const created = await this.prisma.certificate.create({
        data: {
          userId,
          courseId: course.id,
          code: `LMS-${course.id.slice(2, 7).toUpperCase()}-${Date.now().toString().slice(-4)}`,
        },
      });
      return { ...created, issuedAt: created.issuedAt.toISOString() };
    }

    enrollment.status = 'COMPLETED';
    enrollment.completedAt = enrollment.completedAt || new Date().toISOString();
    let cert = this.data.certificates.find((c) => c.userId === userId && c.courseId === course.id);
    if (!cert) {
      cert = {
        id: this.cuid('cert'),
        userId,
        courseId: course.id,
        code: `LMS-${course.id.slice(2, 7).toUpperCase()}-${Date.now().toString().slice(-4)}`,
        issuedAt: new Date().toISOString(),
      };
      this.data.certificates.push(cert);
    }
    return cert;
  }

  private async hasPassedQuiz(userId: string, quizId: string): Promise<boolean> {
    if (this.usePrisma && this.prisma) {
      const attempt = await this.prisma.quizAttempt.findFirst({ where: { userId, quizId, passed: true } });
      return Boolean(attempt);
    }
    return this.data.quizAttempts.some((a) => a.userId === userId && a.quizId === quizId && a.passed);
  }

  async getQuizForCourse(courseId: string): Promise<QuizRecord | null> {
    const course = await this.getCourseById(courseId);
    return course?.quiz || null;
  }

  async submitQuizAttempt(userId: string, quizId: string, answers: number[]) {
    const courses = await this.listCourses();
    const course = courses.find((c) => c.quiz?.id === quizId);
    if (!course || !course.quiz) return null;

    const items = course.quiz.items;
    let correct = 0;
    items.forEach((item, idx) => {
      if (answers[idx] === item.answerIndex) correct += 1;
    });
    const scorePct = items.length > 0 ? Math.round((correct / items.length) * 100) : 100;
    const passed = scorePct >= course.quiz.passPct;

    let attempt: QuizAttemptRecord;
    if (this.usePrisma && this.prisma) {
      const row = await this.prisma.quizAttempt.create({
        data: { quizId, userId, scorePct, passed },
      });
      attempt = { ...row, ts: row.ts.toISOString() };
    } else {
      attempt = {
        id: this.cuid('qa'),
        quizId,
        userId,
        scorePct,
        passed,
        ts: new Date().toISOString(),
      };
      this.data.quizAttempts.push(attempt);
    }

    const certificate = passed ? await this.checkAndCompleteEnrollment(userId, course) : null;
    return { attempt, correct, total: items.length, passPct: course.quiz.passPct, certificate };
  }

  async getUserCertificates(userId: string): Promise<Array<CertificateRecord & { courseTitle: string }>> {
    const courses = await this.listCourses();
    const courseMap = new Map(courses.map((c) => [c.id, c.title]));
    if (this.usePrisma && this.prisma) {
      const rows = await this.prisma.certificate.findMany({ where: { userId } });
      return rows.map((r) => ({
        ...r,
        issuedAt: r.issuedAt.toISOString(),
        courseTitle: courseMap.get(r.courseId) || 'Course',
      }));
    }
    return this.data.certificates
      .filter((c) => c.userId === userId)
      .map((c) => ({ ...c, courseTitle: courseMap.get(c.courseId) || 'Course' }));
  }

  // ---- Ratings & Wishlists ----
  async getCourseRatings(courseId: string): Promise<RatingRecord[]> {
    if (this.usePrisma && this.prisma) {
      const rows = await this.prisma.rating.findMany({
        where: { courseId },
        include: { user: { select: { name: true } } },
        orderBy: { createdAt: 'desc' },
      });
      return rows.map((r) => ({
        id: r.id,
        userId: r.userId,
        userName: r.user?.name || 'Learner',
        courseId: r.courseId,
        stars: r.stars,
        comment: r.comment,
        createdAt: r.createdAt.toISOString(),
      }));
    }
    return this.data.ratings
      .filter((r) => r.courseId === courseId)
      .map((r) => ({
        ...r,
        userName: this.data.users.find((u) => u.id === r.userId)?.name || 'Learner',
      }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async addRating(userId: string, courseId: string, stars: number, comment?: string): Promise<RatingRecord> {
    await this.recordInteraction(userId, courseId, 'rate', { stars });
    if (this.usePrisma && this.prisma) {
      const row = await this.prisma.rating.create({
        data: { userId, courseId, stars, comment },
        include: { user: { select: { name: true } } },
      });
      return {
        id: row.id,
        userId: row.userId,
        userName: row.user?.name || 'Learner',
        courseId: row.courseId,
        stars: row.stars,
        comment: row.comment,
        createdAt: row.createdAt.toISOString(),
      };
    }
    const rec: RatingRecord = {
      id: this.cuid('r'),
      userId,
      courseId,
      stars,
      comment: comment || null,
      createdAt: new Date().toISOString(),
    };
    this.data.ratings.unshift(rec);
    return { ...rec, userName: this.data.users.find((u) => u.id === userId)?.name || 'Learner' };
  }

  async getUserWishlists(userId: string): Promise<string[]> {
    if (this.usePrisma && this.prisma) {
      const rows = await this.prisma.wishlist.findMany({ where: { userId } });
      return rows.map((w) => w.courseId);
    }
    return this.data.wishlists.filter((w) => w.userId === userId).map((w) => w.courseId);
  }

  async toggleWishlist(userId: string, courseId: string): Promise<{ wishlisted: boolean }> {
    if (this.usePrisma && this.prisma) {
      const existing = await this.prisma.wishlist.findUnique({ where: { userId_courseId: { userId, courseId } } });
      if (existing) {
        await this.prisma.wishlist.delete({ where: { id: existing.id } });
        return { wishlisted: false };
      }
      await this.prisma.wishlist.create({ data: { userId, courseId } });
      await this.recordInteraction(userId, courseId, 'wishlist');
      return { wishlisted: true };
    }
    const idx = this.data.wishlists.findIndex((w) => w.userId === userId && w.courseId === courseId);
    if (idx >= 0) {
      this.data.wishlists.splice(idx, 1);
      return { wishlisted: false };
    }
    this.data.wishlists.push({ id: this.cuid('w'), userId, courseId, createdAt: new Date().toISOString() });
    await this.recordInteraction(userId, courseId, 'wishlist');
    return { wishlisted: true };
  }

  // ---- Interactions & Analytics ----
  async recordInteraction(userId: string, courseId: string, event: string, meta?: Record<string, any>) {
    if (this.usePrisma && this.prisma) {
      await this.prisma.interaction.create({ data: { userId, courseId, event, meta: meta || undefined } });
      return;
    }
    this.data.interactions.push({
      id: this.cuid('int'),
      userId,
      courseId,
      event,
      ts: new Date().toISOString(),
      meta: meta || null,
    });
  }

  async exportForRecommender() {
    const courses = await this.listCourses();
    let events: Array<{ user_id: string; course_id: string; event: string; ts: string }> = [];
    if (this.usePrisma && this.prisma) {
      const rows = await this.prisma.interaction.findMany({ orderBy: { ts: 'asc' } });
      events = rows.map((r) => ({ user_id: r.userId, course_id: r.courseId, event: r.event, ts: r.ts.toISOString() }));
    } else {
      events = this.data.interactions.map((i) => ({
        user_id: i.userId,
        course_id: i.courseId,
        event: i.event,
        ts: i.ts,
      }));
    }
    return {
      courses: courses.map((c) => ({
        id: c.id,
        title: c.title,
        desc: c.desc,
        level: c.level,
        tags: c.tags,
        skills: c.skills,
      })),
      events,
    };
  }

  async getAnalyticsSummary() {
    const courses = await this.listCourses();
    const interactions = this.usePrisma && this.prisma
      ? await this.prisma.interaction.findMany()
      : this.data.interactions;
    const enrollments = this.usePrisma && this.prisma
      ? await this.prisma.enrollment.findMany({ include: { progress: true } })
      : this.data.enrollments;
    const attempts = this.usePrisma && this.prisma
      ? await this.prisma.quizAttempt.findMany()
      : this.data.quizAttempts;

    const views = interactions.filter((i) => i.event === 'view').length;
    const enrollEvents = interactions.filter((i) => i.event === 'enroll').length || enrollments.length;
    const recoClicks = interactions.filter((i) => i.event === 'reco_click').length;
    const totalProgress = enrollments.reduce((sum, e) => sum + e.progress.length, 0);
    const completedProgress = enrollments.reduce(
      (sum, e) => sum + e.progress.filter((p) => p.completed).length,
      0,
    );
    const passedQuizzes = attempts.filter((a) => a.passed).length;

    const enrollConversionPct = views + enrollEvents > 0
      ? Number(((enrollEvents / Math.max(views + enrollEvents, 1)) * 100).toFixed(1))
      : 0;
    const lessonCompletionPct = totalProgress > 0
      ? Number(((completedProgress / totalProgress) * 100).toFixed(1))
      : 0;
    const quizPassRatePct = attempts.length > 0
      ? Number(((passedQuizzes / attempts.length) * 100).toFixed(1))
      : 100;
    const recommendationCtrPct = interactions.length > 0
      ? Number(((recoClicks / Math.max(interactions.length, 1)) * 100).toFixed(1))
      : 0;

    return {
      kpis: {
        totalCourses: courses.length,
        totalEnrollments: enrollments.length,
        totalInteractions: interactions.length,
        enrollConversionPct,
        lessonCompletionPct,
        quizPassRatePct,
        recommendationCtrPct,
      },
      topCourses: [...courses]
        .sort((a, b) => (b.enrollmentCount || 0) - (a.enrollmentCount || 0))
        .slice(0, 5)
        .map((c) => ({
          id: c.id,
          title: c.title,
          level: c.level,
          enrollments: c.enrollmentCount || 0,
          avgRating: c.avgRating || 4.6,
        })),
    };
  }
}
