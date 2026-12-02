import { Body, Controller, Get, NotFoundException, Param, Post, Req, UseGuards } from '@nestjs/common';
import { IsArray, IsIn, IsOptional, IsString, MinLength } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { RedisService } from '../cache/redis.service';
import { SearchService } from '../search/search.service';
import { DataStoreService } from '../store/data-store.service';
import { LevelType } from '../store/types';

class CreateCourseDto {
  @IsString()
  @MinLength(3)
  title!: string;

  @IsString()
  @IsOptional()
  subtitle?: string;

  @IsString()
  @MinLength(10)
  desc!: string;

  @IsIn(['BEGINNER', 'INTERMEDIATE', 'ADVANCED'])
  level!: LevelType;

  @IsArray()
  @IsString({ each: true })
  skills!: string[];

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  tags?: string[];

  @IsString()
  @IsOptional()
  thumbUrl?: string;

  @IsArray()
  @IsOptional()
  lessons?: Array<{ title: string; videoUrl?: string; contentMd: string; durationS: number }>;
}

class CreateLessonDto {
  @IsString()
  @MinLength(2)
  title!: string;

  @IsString()
  @IsOptional()
  videoUrl?: string;

  @IsString()
  contentMd!: string;

  durationS!: number;
}

@Controller('courses')
export class CoursesController {
  constructor(
    private readonly store: DataStoreService,
    private readonly search: SearchService,
    private readonly redis: RedisService,
  ) {}

  @Get()
  async listCourses() {
    const cached = await this.redis.getJson('courses:all');
    if (cached) return cached;
    const courses = await this.store.listCourses();
    await this.redis.setJson('courses:all', courses, 30);
    return courses;
  }

  @Get('skills')
  listSkills() {
    return this.store.listSkills();
  }

  @Get(':id')
  async getCourse(@Param('id') id: string) {
    const course = await this.store.getCourseById(id);
    if (!course) throw new NotFoundException('Course not found');
    return course;
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('INSTRUCTOR', 'ADMIN')
  async createCourse(@Req() req: any, @Body() dto: CreateCourseDto) {
    const course = await this.store.createCourse({
      title: dto.title,
      subtitle: dto.subtitle,
      desc: dto.desc,
      level: dto.level,
      skills: dto.skills,
      tags: dto.tags || [],
      thumbUrl: dto.thumbUrl,
      authorId: req.user.sub,
      lessons: dto.lessons,
    });
    await this.search.indexCourse(course);
    await this.redis.delPrefix('courses:');
    return course;
  }

  @Post(':id/lessons')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('INSTRUCTOR', 'ADMIN')
  async addLesson(@Param('id') id: string, @Body() dto: CreateLessonDto) {
    const lesson = await this.store.addLesson(id, dto);
    if (!lesson) throw new NotFoundException('Course not found');
    await this.redis.delPrefix('courses:');
    return lesson;
  }
}
