import { Body, Controller, NotFoundException, Post, Req, UseGuards } from '@nestjs/common';
import { IsBoolean, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { DataStoreService } from '../store/data-store.service';

class UpdateProgressDto {
  @IsString()
  courseId!: string;

  @IsString()
  lessonId!: string;

  @IsNumber()
  @Min(0)
  secondsWatched!: number;

  @IsBoolean()
  @IsOptional()
  completed?: boolean;
}

@Controller('progress')
@UseGuards(JwtAuthGuard)
export class ProgressController {
  constructor(private readonly store: DataStoreService) {}

  @Post()
  async update(@Req() req: any, @Body() dto: UpdateProgressDto) {
    const result = await this.store.updateProgress(
      req.user.sub,
      dto.courseId,
      dto.lessonId,
      dto.secondsWatched,
      dto.completed,
    );
    if (!result) throw new NotFoundException('Course or lesson not found');
    return result;
  }
}
