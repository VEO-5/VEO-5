// Loading the fetched GitHub data (or deterministic sample data) and the
// small calculations every data card shares.

import { readFileSync, existsSync } from 'node:fs';
import { mulberry32 } from './kit.mjs';

const DAY = 86400000;
export const iso = (d) => new Date(d).toISOString().slice(0, 10);
export const addDays = (isoDate, n) => iso(Date.parse(isoDate + 'T00:00:00Z') + n * DAY);

function levelFor(count) {
  if (count <= 0) return 0;
  if (count <= 2) return 1;
  if (count <= 4) return 2;
  if (count <= 7) return 3;
  return 4;
}

// ---------- sample data (used only when there is no fetched data) ----------

export function sampleCalendar(now = new Date()) {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const todayIso = iso(today);
  const dow = new Date(today).getUTCDay();
  const firstSunday = addDays(todayIso, -dow - 52 * 7);
  const rangeStart = addDays(todayIso, -364);
  const rng = mulberry32(20261220);
  const longestStart = 214;
  const longestLen = 27;
  const currentLen = 6;
  const counts = [];
  for (let i = 0; i < 365; i++) {
    const date = addDays(rangeStart, i);
    const wd = new Date(date + 'T00:00:00Z').getUTCDay();
    const r = rng();
    let count = 0;
    const inLongest = i >= longestStart && i < longestStart + longestLen;
    const inCurrent = i >= 365 - currentLen;
    if (inLongest || inCurrent) {
      count = 1 + Math.floor(rng() * 4);
    } else {
      const p = wd === 0 || wd === 6 ? 0.34 : 0.6;
      if (r < p) count = 1 + Math.floor(rng() ** 2 * 10);
    }
    counts.push({ date, count });
  }
  const weeks = [];
  let total = 0;
  for (let w = 0; w < 53; w++) {
    const days = [];
    for (let r = 0; r < 7; r++) {
      const date = addDays(firstSunday, w * 7 + r);
      const idx = Math.round((Date.parse(date + 'T00:00:00Z') - Date.parse(rangeStart + 'T00:00:00Z')) / DAY);
      const inRange = idx >= 0 && idx < 365;
      const count = inRange ? counts[idx].count : 0;
      if (inRange) total += count;
      days.push({ date, count, level: levelFor(count), inRange });
    }
    weeks.push(days);
  }
  return { total, from: rangeStart, to: todayIso, weeks };
}

export function sampleData(username) {
  return {
    source: 'sample',
    fetchedAt: null,
    username,
    stats: { commits: 214, pullRequests: 38, issues: 27, stars: 41, repos: 24, followers: 18 },
    languages: {
      TypeScript: 5837,
      JavaScript: 1462,
      CSS: 1081,
      Python: 791,
      HTML: 463,
      SQL: 214,
      Shell: 158,
      Dockerfile: 94,
    },
    calendar: sampleCalendar(),
  };
}

// ---------- loading ----------

export function loadData(dataPath, username) {
  if (existsSync(dataPath)) {
    try {
      const d = JSON.parse(readFileSync(dataPath, 'utf8'));
      const ok =
        d &&
        d.source === 'github' &&
        d.username === username &&
        d.stats &&
        d.languages &&
        d.calendar &&
        Array.isArray(d.calendar.weeks) &&
        d.calendar.weeks.length > 0;
      if (ok) return { data: d, isSample: false };
      console.warn(`[data] ${dataPath} is not usable GitHub data - falling back to sample data.`);
    } catch (err) {
      console.warn(`[data] could not read ${dataPath} (${err.message}) - falling back to sample data.`);
    }
  }
  return { data: sampleData(username), isSample: true };
}

// ---------- languages ----------

export function computeLanguages(bytesObj) {
  const entries = Object.entries(bytesObj || {})
    .filter(([, v]) => Number.isFinite(v) && v > 0)
    .sort((a, b) => b[1] - a[1]);
  const totalBytes = entries.reduce((s, [, v]) => s + v, 0);
  if (!entries.length) return { items: [], squares: [], totalBytes: 0 };

  const TOP = 6;
  const items = entries.slice(0, TOP).map(([name, bytes]) => ({ name, bytes }));
  const rest = entries.slice(TOP).reduce((s, [, v]) => s + v, 0);
  if (rest > 0) items.push({ name: 'Other', bytes: rest });

  // Each of the 100 squares is 1%: largest-remainder rounding.
  const raw = items.map((it) => (it.bytes / totalBytes) * 100);
  const sq = raw.map(Math.floor);
  let left = 100 - sq.reduce((s, v) => s + v, 0);
  const order = raw
    .map((v, i) => ({ i, frac: v - Math.floor(v) }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (let k = 0; k < left; k++) sq[order[k % order.length].i] += 1;

  items.forEach((it, i) => {
    it.squares = sq[i];
    it.pct = sq[i];
    it.colorIndex = it.name === 'Other' ? 8 : i;
  });
  const kept = items.filter((it) => it.squares > 0);
  if (!kept.some((it) => it.name === 'Other')) {
    // re-pick palette indices so used languages stay distinct from the neutral "Other" slot
    kept.forEach((it, i) => {
      it.colorIndex = i;
    });
  }
  const squares = [];
  kept.forEach((it, i) => {
    for (let k = 0; k < it.squares; k++) squares.push(i);
  });
  return { items: kept, squares, totalBytes };
}

// ---------- streaks ----------

export function computeStreak(calendar) {
  const days = calendar.weeks.flat().filter((d) => d.inRange !== false);
  const total = days.reduce((s, d) => s + d.count, 0);
  const runs = [];
  let i = 0;
  while (i < days.length) {
    if (days[i].count > 0) {
      let j = i;
      while (
        j + 1 < days.length &&
        days[j + 1].count > 0 &&
        Date.parse(days[j + 1].date + 'T00:00:00Z') - Date.parse(days[j].date + 'T00:00:00Z') === DAY
      ) {
        j++;
      }
      runs.push({ length: j - i + 1, start: days[i].date, end: days[j].date });
      i = j + 1;
    } else {
      i++;
    }
  }
  let longest = { length: 0, start: null, end: null };
  for (const r of runs) if (r.length > longest.length) longest = { length: r.length, start: r.start, end: r.end };
  const lastDate = days.length ? days[days.length - 1].date : null;
  let current = { length: 0, start: null, end: null };
  if (lastDate) {
    for (let i = runs.length - 1; i >= 0; i--) {
      const r = runs[i];
      if (r.end === lastDate || r.end === addDays(lastDate, -1)) {
        current = { length: r.length, start: r.start, end: r.end };
        break;
      }
    }
  }
  return { total, current, longest, days };
}

// ---------- formatting ----------

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function fmtDate(isoDate, withYear = true) {
  const [y, m, d] = isoDate.split('-');
  return `${MONTHS[Number(m) - 1]} ${Number(d)}${withYear ? ', ' + y : ''}`;
}

export function fmtRange(a, b) {
  if (!a || !b) return '';
  if (a === b) return fmtDate(a);
  if (a.slice(0, 4) === b.slice(0, 4)) return `${fmtDate(a, false)} - ${fmtDate(b)}`;
  return `${fmtDate(a)} - ${fmtDate(b)}`;
}

export const fmtNum = (v) => Number(v).toLocaleString('en-US');
