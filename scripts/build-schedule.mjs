// Normalizes the raw Tomorrowland CDN dump (raw-data/) into the compact
// schedule.json the SPA consumes. Re-run with `npm run build:schedule` if you
// ever refresh the raw data.
//
// Raw source (public CDN, discovered from the tml-live-lineup web component):
//   config: https://artist-lineup-cdn.tomorrowland.com/config-TL26BE-<uuid>.json
//   stages: https://artist-lineup-cdn.tomorrowland.com/stages-TL26BE-<uuid>.json
//   W1:     https://artist-lineup-cdn.tomorrowland.com/TL26BE-W1-<uuid>.json
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');
const read = (p) => JSON.parse(readFileSync(resolve(root, p), 'utf8'));

const MTBA = 'More to be announced';
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// Derive the weekday from the date string ourselves — the feed mislabels
// 2026-07-19 as "SATURDAY".
function weekday(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

// "2026-07-17 14:30:00+02:00" -> "14:30"
function hhmm(ts) {
  const t = ts.split(' ')[1] ?? '';
  return t.slice(0, 5);
}

const { performances } = read('raw-data/TL26BE-W1.json');
const { stages: stageMeta } = read('raw-data/TL26BE-stages.json');

// Stage display order, as listed by the festival's own stage feed.
const stageOrder = stageMeta.map((s) => s.name);
const stageRank = new Map(stageOrder.map((name, i) => [name, i]));

const real = performances.filter((p) => p.name !== MTBA);

const byDate = new Map();
for (const p of real) {
  if (!byDate.has(p.date)) byDate.set(p.date, []);
  byDate.get(p.date).push(p);
}

const days = [...byDate.keys()].sort().map((date) => {
  const sets = byDate.get(date);
  const byStage = new Map();
  for (const p of sets) {
    const stage = p.stage.name;
    if (!byStage.has(stage)) byStage.set(stage, []);
    byStage.get(stage).push({
      id: p.id,
      title: p.name,
      // Each artist on the set, with the festival's artist id (handy later).
      artists: p.artists.map((a) => ({ id: a.id, name: a.name })),
      start: hhmm(p.startTime),
      end: hhmm(p.endTime),
    });
  }

  const stages = [...byStage.entries()]
    .sort((a, b) => (stageRank.get(a[0]) ?? 99) - (stageRank.get(b[0]) ?? 99))
    .map(([name, list]) => ({
      name,
      sets: list.sort((a, b) => a.start.localeCompare(b.start)),
    }));

  return { date, label: weekday(date), stages };
});

const schedule = {
  festival: 'Tomorrowland Belgium 2026',
  weekend: 'Weekend 1',
  source: 'artist-lineup-cdn.tomorrowland.com (TL26BE / W1)',
  days,
};

const out = resolve(root, 'src/data/schedule.json');
writeFileSync(out, JSON.stringify(schedule, null, 2));

const totalSets = days.reduce((n, d) => n + d.stages.reduce((m, s) => m + s.sets.length, 0), 0);
console.log(
  `Wrote ${out}\n` +
    days.map((d) => `  ${d.date} ${d.label}: ${d.stages.length} stages, ` +
      `${d.stages.reduce((m, s) => m + s.sets.length, 0)} sets`).join('\n') +
    `\n  total: ${totalSets} sets`
);
