# Online Learning & Course Recommendation Platform

Full-stack LMS + Hybrid Recommender microservice platform built with **Next.js (React + Tailwind CSS)**, **NestJS + Prisma + PostgreSQL**, **FastAPI (scikit-learn)**, **Meilisearch**, and **Redis**.

## Architecture

- **`apps/web`** — Next.js App Router frontend (Home "For You", Catalog with faceted search, Course Detail with "Because you watched / Similar Courses", Interactive Lesson Player with progress & Quizzes, Certificates, Skill-Gap Career Planner, Profile & Wishlists, Instructor/Admin Studio & Analytics).
- **`apps/api`** — NestJS REST API with JWT Auth, Role guards (`STUDENT`, `INSTRUCTOR`, `ADMIN`), Prisma ORM (PostgreSQL), Meilisearch course indexing/filtering, Redis caching, interaction event tracking, nightly recommender sync job, and KPI analytics. Includes automatic local fallback store (`DEMO_MODE`) when PostgreSQL/Redis/Meilisearch are offline so you can demo locally right away.
- **`apps/reco`** — FastAPI hybrid recommender microservice combining TF-IDF content similarity (`ngram_range=(1,2)`), item-item collaborative filtering co-occurrence, popularity cold-start fallback, and skill-gap path matching (`/recommend/user`, `/recommend/similar`, `/recommend/skillgap`, `/_load`).
- **`infra`** — `docker-compose.yml`, rich seed dataset (`seed-data.json`), and ETL batch sync script (`sync-reco.mjs`).

## Quick Start (Docker Compose)

```bash
docker compose -f infra/docker-compose.yml up --build
```

## Quick Start (Local Development)

1. **Start Recommender (FastAPI on `:8000`)**
   ```bash
   python -m uvicorn app:app --app-dir apps/reco --port 8000 --reload
   ```
2. **Start LMS API (NestJS on `:3001`)**
   ```bash
   cd apps/api && npm install && npx prisma generate && npm run start:dev
   ```
3. **Start Web App (Next.js on `:3000`)**
   ```bash
   cd apps/web && npm install && npm run dev
   ```

## Demo Accounts

- **Student**: `student@lms.dev` / `password123`
- **Instructor**: `instructor@lms.dev` / `password123`
- **Admin**: `admin@lms.dev` / `password123`

## Testing

- API unit tests: `npm run test:api`
- Recommender tests: `npm run test:reco`
- Playwright E2E tests: `npm run test:e2e`
