#!/usr/bin/env node
// Fetches public GitHub data for the profile cards and writes profile/data/github.json.
//
//   GITHUB_TOKEN=... node profile/fetch.mjs
//
// Primary source: GitHub GraphQL API (contribution calendar, commits, PRs, issues,
// stars, repos, followers, language sizes).
// If the token cannot read contributionsCollection (the built-in Actions GITHUB_TOKEN
// sometimes cannot), it falls back to the REST API plus the public contributions page.
//
// With no GITHUB_TOKEN it prints a note and exits 0, so local renders simply use
// sample data. With a token, a total failure exits 1 so the workflow never replaces
// real cards with sample data.

import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const config = JSON.parse(readFileSync(path.join(here, 'config.json'), 'utf8'));
const DATA_PATH = path.join(here, 'data', 'github.json');
const LOGIN = config.username;
const TOKEN = (process.env.GITHUB_TOKEN || '').trim();
const FORCE_REST = process.argv.includes('--rest');
const API = 'https://api.github.com';
const DAY = 86400000;

const addDays = (isoDate, n) =>
  new Date(Date.parse(isoDate + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);

if (!TOKEN) {
  console.log('No GITHUB_TOKEN set - skipping fetch. Cards will show "Sample data" until real data is fetched.');
  process.exit(0);
}

const headers = {
  Authorization: `Bearer ${TOKEN}`,
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
  'User-Agent': `${LOGIN}-profile-cards`,
};

async function getJson(url, extraHeaders = {}) {
  const res = await fetch(url, { headers: { ...headers, ...extraHeaders }, signal: AbortSignal.timeout(30000) });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`${res.status} ${res.statusText} for ${url.replace(API, '')}: ${body.slice(0, 200)}`);
  }
  return res.json();
}

const LEVELS = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };
const levelFor = (count) => (count <= 0 ? 0 : count <= 2 ? 1 : count <= 4 ? 2 : count <= 7 ? 3 : 4);

// Turn week lists into 53 columns of Sunday..Saturday, padding days outside the
// range with empty squares marked inRange:false.
function normalizeWeeks(rawWeeks) {
  const out = [];
  for (const week of rawWeeks) {
    const days = Array.isArray(week) ? week : week.days || [];
    if (!days.length) continue;
    const first = days[0].date;
    const sunday = addDays(first, -new Date(first + 'T00:00:00Z').getUTCDay());
    const byDow = new Map();
    for (const d of days) byDow.set(new Date(d.date + 'T00:00:00Z').getUTCDay(), d);
    const col = [];
    for (let r = 0; r < 7; r++) {
      const date = addDays(sunday, r);
      const d = byDow.get(r);
      col.push(d ? { date, count: d.count, level: d.level } : { date, count: 0, level: 0, inRange: false });
    }
    out.push(col);
  }
  // keep only the last 53 weeks (GraphQL can occasionally return a partial extra week)
  return out.slice(-53);
}

function finishCalendar(weeks) {
  const real = weeks.flat().filter((d) => d.inRange !== false);
  const total = real.reduce((s, d) => s + d.count, 0);
  const from = real.length ? real[0].date : null;
  const to = real.length ? real[real.length - 1].date : null;
  return { total, from, to, weeks };
}

// ---------- primary: GraphQL ----------

async function viaGraphQL() {
  const query = `query($login: String!) {
    user(login: $login) {
      followers { totalCount }
      repositories(ownerAffiliations: OWNER, isFork: false, first: 100, orderBy: {field: STARGAZERS, direction: DESC}) {
        totalCount
        nodes {
          name
          isPrivate
          stargazerCount
          primaryLanguage { name }
          languages(first: 10, orderBy: {field: SIZE, direction: DESC}) {
            edges { size node { name } }
          }
        }
      }
      contributionsCollection {
        restrictedContributionsCount
        totalCommitContributions
        totalIssueContributions
        totalPullRequestContributions
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays { date contributionCount contributionLevel }
          }
        }
      }
    }
  }`;
  const res = await fetch(`${API}/graphql`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables: { login: LOGIN } }),
    signal: AbortSignal.timeout(30000),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || (json.errors && json.errors.length) || !json.data || !json.data.user) {
    const msg = json.errors ? json.errors.map((e) => e.message).join('; ') : `${res.status} ${res.statusText}`;
    throw new Error(`GraphQL failed: ${msg}`);
  }
  const u = json.data.user;
  const cc = u.contributionsCollection;
  const weeks = normalizeWeeks(
    cc.contributionCalendar.weeks.map((w) =>
      w.contributionDays.map((d) => ({
        date: d.date,
        count: d.contributionCount,
        level: LEVELS[d.contributionLevel] ?? levelFor(d.contributionCount),
      }))
    )
  );
  const calendar = finishCalendar(weeks);
  if (!calendar.weeks.length) throw new Error('GraphQL returned an empty contribution calendar');

  // Public work only, even though the viewer's token can also see private repos.
  const repos = (u.repositories.nodes || []).filter((r) => !r.isPrivate);
  const languages = {};
  let stars = 0;
  for (const r of repos) {
    stars += r.stargazerCount || 0;
    for (const e of r.languages?.edges || []) {
      const name = e.node?.name;
      if (name) languages[name] = (languages[name] || 0) + (e.size || 0);
    }
  }
  const followers = u.followers?.totalCount ?? 0;
  return {
    profile: { name: config.name, followers, publicRepos: repos.length },
    stats: {
      commits: cc.totalCommitContributions ?? 0,
      pullRequests: cc.totalPullRequestContributions ?? 0,
      issues: cc.totalIssueContributions ?? 0,
      stars,
      repos: repos.length,
      followers,
    },
    languages,
    calendar,
    method: 'graphql',
  };
}

// ---------- fallback: REST + public contributions page ----------

async function scrapeContributions() {
  const res = await fetch(`https://github.com/users/${LOGIN}/contributions`, {
    headers: { 'User-Agent': `${LOGIN}-profile-cards`, Accept: 'text/html' },
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`contributions page returned ${res.status}`);
  const html = await res.text();
  const counts = new Map();
  for (const m of html.matchAll(/<tool-tip[^>]*\bfor="([^"]+)"[^>]*>([\s\S]*?)<\/tool-tip>/g)) {
    const text = m[2].replace(/<[^>]+>/g, '').trim();
    const num = text.match(/^([\d,]+)\s+contribution/i);
    counts.set(m[1], num ? Number(num[1].replace(/,/g, '')) : /^No contributions/i.test(text) ? 0 : 0);
  }
  const days = [];
  const tdRe = /<td\b([^>]*)>/g;
  for (const m of html.matchAll(tdRe)) {
    const attrs = m[1];
    const date = (attrs.match(/data-date="(\d{4}-\d{2}-\d{2})"/) || [])[1];
    if (!date) continue;
    const id = (attrs.match(/\bid="([^"]+)"/) || [])[1];
    const level = Number((attrs.match(/data-level="(\d)"/) || [])[1] || 0);
    const count = counts.has(id) ? counts.get(id) : level === 0 ? 0 : 1;
    days.push({ date, count, level: Number.isFinite(level) ? level : levelFor(count) });
  }
  days.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  if (!days.length) throw new Error('could not parse any days from the contributions page');
  // group into weeks (Sunday first)
  const first = days[0].date;
  const sunday = addDays(first, -new Date(first + 'T00:00:00Z').getUTCDay());
  const map = new Map(days.map((d) => [d.date, d]));
  const rawWeeks = [];
  for (let s = sunday; s <= days[days.length - 1].date; s = addDays(s, 7)) {
    const week = [];
    for (let r = 0; r < 7; r++) {
      const d = map.get(addDays(s, r));
      if (d) week.push(d);
    }
    rawWeeks.push(week);
  }
  return normalizeWeeks(rawWeeks);
}

async function viaRest() {
  const user = await getJson(`${API}/users/${LOGIN}`);
  const repos = (await getJson(`${API}/users/${LOGIN}/repos?per_page=100&type=owner&sort=pushed`)).filter((r) => !r.fork);
  let stars = 0;
  const languages = {};
  for (const r of repos) {
    stars += r.stargazers_count || 0;
    try {
      const langs = await getJson(`${API}/repos/${r.full_name}/languages`);
      for (const [name, size] of Object.entries(langs)) languages[name] = (languages[name] || 0) + size;
    } catch (err) {
      console.warn(`[fetch] languages skipped for ${r.name}: ${err.message}`);
    }
  }
  const weeks = await scrapeContributions();
  const calendar = finishCalendar(weeks);
  const sinceDate = calendar.from;
  const countSearch = async (url, extra = {}) => {
    try {
      const j = await getJson(url, extra);
      return j.total_count ?? 0;
    } catch (err) {
      console.warn(`[fetch] search skipped: ${err.message}`);
      return 0;
    }
  };
  // Public repositories only, matching the GraphQL path (private work never leaks in).
  const q = encodeURIComponent(`author:${LOGIN} created:>=${sinceDate} is:public`);
  const pullRequests = await countSearch(`${API}/search/issues?q=${q}+is:pr&per_page=1`);
  const issues = await countSearch(`${API}/search/issues?q=${q}+is:issue&per_page=1`);
  const commits = await countSearch(
    `${API}/search/commits?q=${encodeURIComponent(`author:${LOGIN} committer-date:>=${sinceDate} is:public`)}&per_page=1`
  );
  return {
    profile: { name: user.name || config.name, followers: user.followers ?? 0, publicRepos: repos.length },
    stats: {
      commits,
      pullRequests,
      issues,
      stars,
      repos: repos.length,
      followers: user.followers ?? 0,
    },
    languages,
    calendar,
    method: 'rest',
  };
}

// ---------- run ----------

let result;
let usedFallback = FORCE_REST;
if (!FORCE_REST) {
  try {
    result = await viaGraphQL();
  } catch (err) {
    console.warn(`[fetch] ${err.message}`);
    console.warn('[fetch] falling back to REST + public contributions page...');
    usedFallback = true;
  }
}
if (usedFallback) {
  result = await viaRest();
}

const out = {
  source: 'github',
  fetchedAt: new Date().toISOString(),
  username: LOGIN,
  ...result,
};
if (!out.calendar.weeks.length) {
  console.error('[fetch] no contribution calendar returned - refusing to write incomplete data.');
  process.exit(1);
}
mkdirSync(path.dirname(DATA_PATH), { recursive: true });
writeFileSync(DATA_PATH, JSON.stringify(out, null, 2) + '\n');
const s = out.stats;
console.log(
  `[fetch] wrote ${path.relative(process.cwd(), DATA_PATH)} via ${out.method}: ` +
    `${s.commits} commits, ${s.pullRequests} PRs, ${s.issues} issues, ${s.stars} stars, ${s.repos} repos, ` +
    `${out.calendar.total} contributions, ${Object.keys(out.languages).length} languages`
);
