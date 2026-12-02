import { Test } from '@nestjs/testing';
import { JwtModule } from '@nestjs/jwt';
import { AuthService } from './auth/auth.service';
import { SearchService } from './search/search.service';
import { DataStoreService } from './store/data-store.service';

describe('LMS API Core Services', () => {
  let store: DataStoreService;
  let auth: AuthService;
  let search: SearchService;

  beforeEach(async () => {
    process.env.DEMO_MODE = 'true';
    const moduleRef = await Test.createTestingModule({
      imports: [
        JwtModule.register({
          secret: 'test-secret',
          signOptions: { expiresIn: '1d' },
        }),
      ],
      providers: [DataStoreService, AuthService, SearchService],
    }).compile();

    store = moduleRef.get(DataStoreService);
    store.loadSeedData();
    auth = moduleRef.get(AuthService);
    search = moduleRef.get(SearchService);
  });

  it('authenticates seeded student and returns JWT', async () => {
    const res = await auth.login('student@lms.dev', 'password123');
    expect(res.token).toBeTruthy();
    expect(res.user.email).toBe('student@lms.dev');
    expect(res.user.role).toBe('STUDENT');
  });

  it('searches courses with typo tolerance and filters', async () => {
    const res = await search.searchCourses({ q: 'Pythn', level: 'BEGINNER' });
    expect(res.hits.length).toBeGreaterThan(0);
    expect(res.hits.some((c) => c.skills.includes('Python'))).toBe(true);
  });

  it('updates progress, scores quiz, and issues certificate on completion', async () => {
    const courseId = 'c-python-ml';
    await store.enrollUser('u-student-1', courseId);
    const course = await store.getCourseById(courseId);
    expect(course).toBeTruthy();

    for (const lesson of course!.lessons) {
      await store.updateProgress('u-student-1', courseId, lesson.id, lesson.durationS);
    }

    const quizRes = await store.submitQuizAttempt('u-student-1', course!.quiz!.id, [0, 1]);
    expect(quizRes).toBeTruthy();
    expect(quizRes!.attempt.passed).toBe(true);
    expect(quizRes!.attempt.scorePct).toBe(100);
    expect(quizRes!.certificate).toBeTruthy();
  });
});
