// Nightly / manual ETL batch job: exports courses & interactions from the LMS API (or seed-data.json)
// and pushes them to the FastAPI recommender /_load endpoint.
import fs from 'node:fs';
import path from 'node:path';

const API_URL = process.env.API_URL || 'http://localhost:3001';
const RECO_URL = process.env.RECO_URL || 'http://localhost:8000';

async function main() {
  let courses = [];
  let events = [];

  try {
    const res = await fetch(`${API_URL}/interactions/export`);
    if (res.ok) {
      const payload = await res.json();
      courses = payload.courses || [];
      events = payload.events || [];
      console.log(`Fetched ${courses.length} courses and ${events.length} events from API`);
    }
  } catch {
    // Fallback to seed-data.json when API isn't running
  }

  if (courses.length === 0) {
    const seedPath = path.resolve(import.meta.dirname, 'seed-data.json');
    const seed = JSON.parse(fs.readFileSync(seedPath, 'utf-8'));
    courses = seed.courses.map((c) => ({
      id: c.id,
      title: c.title,
      desc: c.desc,
      level: c.level,
      tags: c.tags || [],
      skills: c.skills || [],
    }));
    events = seed.interactions.map((i) => ({
      user_id: i.userId,
      course_id: i.courseId,
      event: i.event,
      ts: i.ts,
    }));
    console.log(`Loaded ${courses.length} courses and ${events.length} events from seed-data.json`);
  }

  const outDir = path.resolve(import.meta.dirname, 'etl');
  fs.mkdirSync(outDir, { recursive: true });
  const csvRows = ['user_id,course_id,event,ts', ...events.map((e) => `${e.user_id},${e.course_id},${e.event},${e.ts}`)];
  fs.writeFileSync(path.join(outDir, `interactions-${new Date().toISOString().slice(0, 10)}.csv`), csvRows.join('\n'));

  const recoRes = await fetch(`${RECO_URL}/_load`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ courses, events }),
  });
  if (!recoRes.ok) {
    throw new Error(`Recommender /_load failed: ${recoRes.status} ${await recoRes.text()}`);
  }
  console.log('Recommender synchronized:', await recoRes.json());
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
