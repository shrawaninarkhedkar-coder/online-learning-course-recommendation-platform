import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { IsArray, IsInt, IsOptional, IsString } from 'class-validator';
import { RedisService } from '../cache/redis.service';
import { DataStoreService } from '../store/data-store.service';

class SkillGapDto {
  @IsArray()
  @IsString({ each: true })
  user_skills!: string[];

  @IsArray()
  @IsString({ each: true })
  target_skills!: string[];

  @IsInt()
  @IsOptional()
  k?: number;
}

@Controller('reco')
export class RecoController {
  constructor(
    private readonly store: DataStoreService,
    private readonly redis: RedisService,
  ) {}

  private recoBaseUrl() {
    return process.env.RECO_URL || 'http://localhost:8000';
  }

  private async ensureLoaded() {
    const payload = await this.store.exportForRecommender();
    await fetch(`${this.recoBaseUrl()}/_load`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  }

  private async hydrateCourses(ids: string[]) {
    const courses = await this.store.listCourses();
    const map = new Map(courses.map((c) => [c.id, c]));
    return ids.map((id) => map.get(id)).filter(Boolean);
  }

  @Get('user')
  async forUser(@Query('user_id') userId = '', @Query('k') k = '8') {
    const limit = Math.min(Math.max(Number(k) || 8, 1), 24);
    const cacheKey = `reco:user:${userId}:${limit}`;
    const cached = await this.redis.getJson<any>(cacheKey);
    if (cached) return cached;

    try {
      let res = await fetch(`${this.recoBaseUrl()}/recommend/user?user_id=${encodeURIComponent(userId)}&k=${limit}`);
      if (res.ok) {
        let data = await res.json();
        if (!data.items || data.items.length === 0) {
          await this.ensureLoaded();
          res = await fetch(`${this.recoBaseUrl()}/recommend/user?user_id=${encodeURIComponent(userId)}&k=${limit}`);
          if (res.ok) data = await res.json();
        }
        const courses = await this.hydrateCourses(data.items || []);
        const out = { source: data.source || 'hybrid', items: data.items || [], reasons: data.reasons || {}, courses };
        await this.redis.setJson(cacheKey, out, 20);
        return out;
      }
    } catch {
      // Fallback when recommender is offline
    }

    const courses = (await this.store.listCourses()).slice(0, limit);
    return {
      source: 'popular-fallback',
      items: courses.map((c) => c.id),
      reasons: {},
      courses,
    };
  }

  @Get('similar')
  async similar(@Query('course_id') courseId: string, @Query('k') k = '4') {
    const limit = Math.min(Math.max(Number(k) || 4, 1), 12);
    try {
      let res = await fetch(`${this.recoBaseUrl()}/recommend/similar?course_id=${encodeURIComponent(courseId)}&k=${limit}`);
      if (res.ok) {
        let data = await res.json();
        if (!data.items || data.items.length === 0) {
          await this.ensureLoaded();
          res = await fetch(`${this.recoBaseUrl()}/recommend/similar?course_id=${encodeURIComponent(courseId)}&k=${limit}`);
          if (res.ok) data = await res.json();
        }
        const courses = await this.hydrateCourses(data.items || []);
        return { source: 'tfidf-cosine', items: data.items || [], courses };
      }
    } catch {
      // Fallback
    }

    const all = await this.store.listCourses();
    const target = all.find((c) => c.id === courseId);
    const others = all
      .filter((c) => c.id !== courseId)
      .sort((a, b) => {
        const overlapA = a.skills.filter((s) => target?.skills.includes(s)).length;
        const overlapB = b.skills.filter((s) => target?.skills.includes(s)).length;
        return overlapB - overlapA;
      })
      .slice(0, limit);
    return { source: 'skill-overlap-fallback', items: others.map((c) => c.id), courses: others };
  }

  @Post('skillgap')
  async skillGap(@Body() dto: SkillGapDto) {
    const limit = dto.k || 8;
    try {
      let res = await fetch(`${this.recoBaseUrl()}/recommend/skillgap`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_skills: dto.user_skills, target_skills: dto.target_skills, k: limit }),
      });
      if (res.ok) {
        let data = await res.json();
        if (!data.items || data.items.length === 0) {
          await this.ensureLoaded();
          res = await fetch(`${this.recoBaseUrl()}/recommend/skillgap`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ user_skills: dto.user_skills, target_skills: dto.target_skills, k: limit }),
          });
          if (res.ok) data = await res.json();
        }
        const courses = await this.hydrateCourses(data.items || []);
        return {
          source: 'skillgap',
          missingSkills: data.missing_skills || [],
          items: data.items || [],
          courses,
        };
      }
    } catch {
      // Fallback
    }

    const userSet = new Set(dto.user_skills.map((s) => s.toLowerCase()));
    const missing = dto.target_skills.filter((s) => !userSet.has(s.toLowerCase()));
    const all = await this.store.listCourses();
    const matched = all
      .filter((c) => c.skills.some((s) => missing.some((m) => m.toLowerCase() === s.toLowerCase())))
      .slice(0, limit);
    return {
      source: 'skillgap-fallback',
      missingSkills: missing,
      items: matched.map((c) => c.id),
      courses: matched,
    };
  }
}
