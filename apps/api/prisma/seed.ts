import { PrismaClient, Role, Level, EnrollStatus } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import * as fs from 'node:fs';
import * as path from 'node:path';

const prisma = new PrismaClient();

async function main() {
  const seedPath = path.resolve(__dirname, '../../../infra/seed-data.json');
  const raw = JSON.parse(fs.readFileSync(seedPath, 'utf-8'));

  for (const s of raw.skills as string[]) {
    await prisma.skill.upsert({
      where: { name: s },
      update: {},
      create: { name: s },
    });
  }

  for (const u of raw.users) {
    const password = await bcrypt.hash(u.password, 10);
    await prisma.user.upsert({
      where: { email: u.email },
      update: { name: u.name, role: u.role as Role, targetRole: u.targetRole, targetSkills: u.targetSkills || [] },
      create: {
        id: u.id,
        email: u.email,
        password,
        name: u.name,
        role: u.role as Role,
        targetRole: u.targetRole,
        targetSkills: u.targetSkills || [],
      },
    });
  }

  for (const c of raw.courses) {
    await prisma.course.upsert({
      where: { id: c.id },
      update: {
        title: c.title,
        subtitle: c.subtitle,
        desc: c.desc,
        level: c.level as Level,
        tags: c.tags || [],
        thumbUrl: c.thumbUrl,
      },
      create: {
        id: c.id,
        title: c.title,
        subtitle: c.subtitle,
        desc: c.desc,
        level: c.level as Level,
        tags: c.tags || [],
        thumbUrl: c.thumbUrl,
        authorId: c.authorId,
        skills: {
          connect: (c.skills || []).map((name: string) => ({ name })),
        },
      },
    });

    for (const l of c.lessons || []) {
      await prisma.lesson.upsert({
        where: { id: l.id },
        update: { title: l.title, videoUrl: l.videoUrl, contentMd: l.contentMd, order: l.order, durationS: l.durationS },
        create: {
          id: l.id,
          courseId: c.id,
          title: l.title,
          videoUrl: l.videoUrl,
          contentMd: l.contentMd,
          order: l.order,
          durationS: l.durationS,
        },
      });
    }

    if (c.quiz) {
      await prisma.quiz.upsert({
        where: { id: c.quiz.id },
        update: { title: c.quiz.title, items: c.quiz.items, passPct: c.quiz.passPct },
        create: {
          id: c.quiz.id,
          courseId: c.id,
          title: c.quiz.title,
          items: c.quiz.items,
          passPct: c.quiz.passPct,
        },
      });
    }
  }

  for (const e of raw.enrollments || []) {
    await prisma.enrollment.upsert({
      where: { userId_courseId: { userId: e.userId, courseId: e.courseId } },
      update: { status: e.status as EnrollStatus },
      create: {
        id: e.id,
        userId: e.userId,
        courseId: e.courseId,
        status: e.status as EnrollStatus,
        startedAt: new Date(e.startedAt),
        completedAt: e.completedAt ? new Date(e.completedAt) : null,
      },
    });
  }

  console.log('Seeded PostgreSQL successfully.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
