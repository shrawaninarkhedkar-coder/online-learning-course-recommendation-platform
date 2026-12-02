import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { MeiliSearch } from 'meilisearch';
import { DataStoreService } from '../store/data-store.service';
import { CourseRecord } from '../store/types';

@Injectable()
export class SearchService implements OnModuleInit {
  private readonly logger = new Logger(SearchService.name);
  private client: MeiliSearch | null = null;
  private meiliReady = false;

  constructor(private readonly store: DataStoreService) {}

  async onModuleInit() {
    if (!process.env.MEILI_HOST || process.env.DEMO_MODE === 'true') {
      this.logger.log('Using in-memory fuzzy search fallback (Meilisearch disabled in DEMO_MODE)');
      return;
    }
    try {
      const client = new MeiliSearch({
        host: process.env.MEILI_HOST,
        apiKey: process.env.MEILI_API_KEY,
      });
      await client.health();
      this.client = client;
      const index = client.index('courses');
      await index.updateFilterableAttributes(['level', 'skills', 'tags', 'avgRating']);
      await index.updateSearchableAttributes(['title', 'subtitle', 'desc', 'skills', 'tags']);
      this.meiliReady = true;
      await this.reindexAll();
      this.logger.log('Connected & indexed courses in Meilisearch');
    } catch {
      this.logger.warn('Meilisearch unavailable; using in-memory fuzzy search fallback');
    }
  }

  async reindexAll() {
    if (!this.meiliReady || !this.client) return;
    const courses = await this.store.listCourses();
    await this.client.index('courses').addDocuments(courses);
  }

  async indexCourse(course: CourseRecord) {
    if (!this.meiliReady || !this.client) return;
    try {
      await this.client.index('courses').addDocuments([course]);
    } catch {
      // Ignore transient search sync errors
    }
  }

  async searchCourses(params: { q?: string; level?: string; skill?: string; minRating?: number }) {
    const q = (params.q || '').trim();
    const level = params.level?.trim();
    const skill = params.skill?.trim();
    const minRating = params.minRating ? Number(params.minRating) : undefined;

    if (this.meiliReady && this.client) {
      try {
        const filters: string[] = [];
        if (level) filters.push(`level = "${level}"`);
        if (skill) filters.push(`skills = "${skill}"`);
        if (minRating) filters.push(`avgRating >= ${minRating}`);
        const res = await this.client.index('courses').search<CourseRecord>(q, {
          filter: filters.length ? filters : undefined,
          limit: 24,
        });
        return { engine: 'meilisearch', hits: res.hits, total: res.estimatedTotalHits ?? res.hits.length };
      } catch {
        // Fall through to local fuzzy search
      }
    }

    const courses = await this.store.listCourses();
    const tokens = q.toLowerCase().split(/\s+/).filter(Boolean);

    const scored = courses
      .filter((c) => {
        if (level && c.level !== level) return false;
        if (skill && !c.skills.some((s) => s.toLowerCase() === skill.toLowerCase())) return false;
        if (minRating && (c.avgRating || 0) < minRating) return false;
        return true;
      })
      .map((c) => {
        if (tokens.length === 0) return { course: c, score: 1 };
        const haystack = `${c.title} ${c.subtitle || ''} ${c.desc} ${c.skills.join(' ')} ${c.tags.join(' ')}`.toLowerCase();
        let score = 0;
        for (const t of tokens) {
          if (c.title.toLowerCase().includes(t)) score += 5;
          if (c.skills.some((s) => s.toLowerCase().includes(t))) score += 4;
          if (haystack.includes(t)) score += 2;
          else if (this.fuzzyMatch(t, haystack)) score += 1;
        }
        return { course: c, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((x) => x.course);

    return { engine: 'local-fuzzy', hits: scored.slice(0, 24), total: scored.length };
  }

  private fuzzyMatch(token: string, haystack: string): boolean {
    if (token.length < 3) return false;
    const words = haystack.split(/[^a-z0-9]+/);
    return words.some((w) => {
      if (Math.abs(w.length - token.length) > 2) return false;
      let diffs = 0;
      const minLen = Math.min(w.length, token.length);
      for (let i = 0; i < minLen; i++) {
        if (w[i] !== token[i]) diffs++;
      }
      diffs += Math.abs(w.length - token.length);
      return diffs <= 2;
    });
  }
}
