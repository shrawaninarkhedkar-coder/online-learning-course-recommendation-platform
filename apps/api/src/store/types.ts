export type RoleType = 'STUDENT' | 'INSTRUCTOR' | 'ADMIN';
export type LevelType = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
export type EnrollStatusType = 'ACTIVE' | 'COMPLETED' | 'DROPPED';

export interface UserRecord {
  id: string;
  email: string;
  password: string;
  name: string;
  role: RoleType;
  targetRole?: string | null;
  targetSkills: string[];
  createdAt: string;
}

export interface LessonRecord {
  id: string;
  courseId: string;
  title: string;
  videoUrl?: string | null;
  contentMd: string;
  order: number;
  durationS: number;
}

export interface QuizItem {
  q: string;
  options: string[];
  answerIndex: number;
}

export interface QuizRecord {
  id: string;
  courseId: string;
  lessonId?: string | null;
  title: string;
  passPct: number;
  items: QuizItem[];
}

export interface CourseRecord {
  id: string;
  title: string;
  subtitle?: string | null;
  desc: string;
  level: LevelType;
  skills: string[];
  tags: string[];
  thumbUrl?: string | null;
  authorId: string;
  authorName?: string;
  createdAt: string;
  lessons: LessonRecord[];
  quiz?: QuizRecord | null;
  avgRating?: number;
  ratingCount?: number;
  enrollmentCount?: number;
}

export interface ProgressRecord {
  id: string;
  enrollmentId: string;
  lessonId: string;
  completed: boolean;
  secondsWatched: number;
  updatedAt: string;
}

export interface EnrollmentRecord {
  id: string;
  userId: string;
  courseId: string;
  status: EnrollStatusType;
  startedAt: string;
  completedAt?: string | null;
  progress: ProgressRecord[];
}

export interface RatingRecord {
  id: string;
  userId: string;
  userName?: string;
  courseId: string;
  stars: number;
  comment?: string | null;
  createdAt: string;
}

export interface WishlistRecord {
  id: string;
  userId: string;
  courseId: string;
  createdAt: string;
}

export interface InteractionRecord {
  id: string;
  userId: string;
  courseId: string;
  event: string;
  ts: string;
  meta?: Record<string, any> | null;
}

export interface QuizAttemptRecord {
  id: string;
  quizId: string;
  userId: string;
  scorePct: number;
  passed: boolean;
  ts: string;
}

export interface CertificateRecord {
  id: string;
  userId: string;
  courseId: string;
  code: string;
  issuedAt: string;
}
