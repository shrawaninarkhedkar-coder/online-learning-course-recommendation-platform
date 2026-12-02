import { Body, Controller, Get, NotFoundException, Param, Post, Req, UseGuards } from '@nestjs/common';
import { IsArray, IsInt } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { DataStoreService } from '../store/data-store.service';

class SubmitQuizDto {
  @IsArray()
  @IsInt({ each: true })
  answers!: number[];
}

@Controller('quizzes')
export class QuizzesController {
  constructor(private readonly store: DataStoreService) {}

  @Get('course/:courseId')
  async getQuiz(@Param('courseId') courseId: string) {
    const quiz = await this.store.getQuizForCourse(courseId);
    if (!quiz) return null;
    return {
      id: quiz.id,
      courseId: quiz.courseId,
      title: quiz.title,
      passPct: quiz.passPct,
      items: quiz.items.map((item) => ({ q: item.q, options: item.options })),
    };
  }

  @Post(':id/attempt')
  @UseGuards(JwtAuthGuard)
  async submit(@Req() req: any, @Param('id') id: string, @Body() dto: SubmitQuizDto) {
    const res = await this.store.submitQuizAttempt(req.user.sub, id, dto.answers);
    if (!res) throw new NotFoundException('Quiz not found');
    return res;
  }
}
