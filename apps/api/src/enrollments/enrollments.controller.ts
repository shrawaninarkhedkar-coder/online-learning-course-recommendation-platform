import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { IsString } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { DataStoreService } from '../store/data-store.service';

class EnrollDto {
  @IsString()
  courseId!: string;
}

@Controller('enrollments')
@UseGuards(JwtAuthGuard)
export class EnrollmentsController {
  constructor(private readonly store: DataStoreService) {}

  @Get('my')
  async myEnrollments(@Req() req: any) {
    const enrollments = await this.store.getUserEnrollments(req.user.sub);
    const courses = await this.store.listCourses();
    const courseMap = new Map(courses.map((c) => [c.id, c]));
    return enrollments.map((e) => {
      const course = courseMap.get(e.courseId);
      const totalLessons = course?.lessons.length || 0;
      const completedLessons = e.progress.filter((p) => p.completed).length;
      const pct = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;
      return {
        ...e,
        progressPct: e.status === 'COMPLETED' ? 100 : pct,
        course,
      };
    });
  }

  @Post()
  enroll(@Req() req: any, @Body() dto: EnrollDto) {
    return this.store.enrollUser(req.user.sub, dto.courseId);
  }

  @Get('certificates')
  certificates(@Req() req: any) {
    return this.store.getUserCertificates(req.user.sub);
  }
}
