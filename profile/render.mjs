#!/usr/bin/env node
// Draws every card twice (light + dark) into profile/cards/, validates every SVG,
// and writes README.md plus the local preview page (.preview/index.html).

import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { XMLValidator } from 'fast-xml-parser';
import { THEMES } from './src/theme.mjs';
import { loadData } from './src/data.mjs';
import { buildPhotoGrid } from './src/photo.mjs';
import { buildHeader } from './src/cards/header.mjs';
import { buildAbout } from './src/cards/about.mjs';
import { buildStack } from './src/cards/stack.mjs';
import { buildStats } from './src/cards/stats.mjs';
import { buildLanguages } from './src/cards/languages.mjs';
import { buildStreak } from './src/cards/streak.mjs';
import { buildProjectsHeading, buildProjectCards } from './src/cards/projects.mjs';
import { buildLinks } from './src/cards/links.mjs';
import { buildFooter } from './src/cards/footer.mjs';
import { buildReadme } from './src/readme.mjs';
import { writePreview } from './src/preview.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..');
const config = JSON.parse(readFileSync(path.join(here, 'config.json'), 'utf8'));
const dataPath = path.join(here, 'data', 'github.json');
const { data, isSample } = loadData(dataPath, config.username);
const photo = await buildPhotoGrid(path.join(here, 'avatar.jpg'));

function buildCards(ctx) {
  return [
    buildHeader(ctx),
    buildAbout(ctx),
    buildStack(ctx),
    buildStats(ctx),
    buildLanguages(ctx),
    buildStreak(ctx),
    buildProjectsHeading(ctx, (config.projects || []).length),
    ...buildProjectCards(ctx),
    ...buildLinks(ctx),
    buildFooter(ctx),
  ];
}

// Cards are loaded as images inside README.md: they must be well-formed XML,
// self-contained (no scripts, no external files), and every internal reference
// (use href, url(#id)) must resolve inside the same SVG.
function validateSvg(svg, where, { isStatic = false } = {}) {
  const xml = XMLValidator.validate(svg, { allowBooleanAttributes: false });
  if (xml !== true) {
    throw new Error(`${where}: invalid XML - ${xml.err.msg} (line ${xml.err.line}, col ${xml.err.col})`);
  }
  const forbidden = [
    [/<script\b/i, '<script>'],
    [/<foreignObject\b/i, '<foreignObject>'],
    [/<image\b/i, '<image>'],
    [/\b(?:href|src)\s*=\s*["'](?:https?:|\/\/|data:(?!font\/))/i, 'external href/src'],
    [/@import\b/i, '@import'],
    [/url\(\s*["']?(?:https?:|\/\/)/i, 'external url()'],
  ];
  for (const [re, label] of forbidden) {
    if (re.test(svg)) throw new Error(`${where}: forbidden ${label} found - cards must be self-contained`);
  }
  if (!/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/.test(svg)) throw new Error(`${where}: missing SVG root namespace`);
  const ids = new Set([...svg.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
  for (const m of svg.matchAll(/\bhref="#([^"]+)"/g)) {
    if (!ids.has(m[1])) throw new Error(`${where}: href="#${m[1]}" does not resolve`);
  }
  for (const m of svg.matchAll(/url\(#([^)]+)\)/g)) {
    if (!ids.has(m[1])) throw new Error(`${where}: url(#${m[1]}) does not resolve`);
  }
  if (ids.size) {
    const dupes = [...svg.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
    if (new Set(dupes).size !== dupes.length) throw new Error(`${where}: duplicate id attribute`);
  }
  if (!svg.includes('@font-face') || !svg.includes('data:font/woff2;base64,')) throw new Error(`${where}: missing embedded font`);
  if (isStatic) {
    // static variants must be the finished card with zero movement
    if (/@keyframes|animation-name|animation-duration|:animated\b/.test(svg)) throw new Error(`${where}: static card still contains animation rules`);
    if (!svg.includes('.fx{opacity:0}')) throw new Error(`${where}: static card lost its transient-fx rule`);
    return;
  }
  // every animation-name used by a class must have a matching @keyframes
  const animNames = new Set([...svg.matchAll(/animation-name:([A-Za-z0-9_-]+)/g)].map((m) => m[1]));
  for (const name of animNames) {
    if (!svg.includes(`@keyframes ${name}{`)) throw new Error(`${where}: animation-name ${name} has no @keyframes`);
  }
  // every keyframe class emitted must be referenced
  const defined = new Set([...svg.matchAll(/@keyframes ([A-Za-z0-9_-]+)\{/g)].map((m) => m[1]));
  for (const name of defined) {
    if (!animNames.has(name)) throw new Error(`${where}: @keyframes ${name} is never used`);
  }
  if (defined.size === 0) throw new Error(`${where}: animated card has no keyframes`);
  if (!svg.includes('@media (prefers-reduced-motion:reduce)')) throw new Error(`${where}: missing reduced-motion rule`);
}

const WIDTH_RULES = {
  full: new Set(['header', 'about', 'stack', 'streak', 'projects-heading', 'footer']),
  half: new Set(['stats', 'languages']),
};
function expectedWidth(id) {
  if (WIDTH_RULES.full.has(id)) return 1280;
  if (WIDTH_RULES.half.has(id)) return 630;
  if (id.startsWith('project-')) return 630;
  if (id.startsWith('link-')) return 300;
  return null;
}

const cardsDir = path.join(here, 'cards');
rmSync(cardsDir, { recursive: true, force: true });
const built = {};
let files = 0;
let totalBytes = 0;

// Each card is drawn four times: animated light + dark (the main cards) and
// static light + dark (finished state only, for prefers-reduced-motion).
const SETS = [
  { mode: 'light', dir: 'light', isStatic: false },
  { mode: 'dark', dir: 'dark', isStatic: false },
  { mode: 'light', dir: 'static/light', isStatic: true },
  { mode: 'dark', dir: 'static/dark', isStatic: true },
];
for (const set of SETS) {
  const ctx = { config, theme: THEMES[set.mode], data, isSample, photo, static: set.isStatic };
  const cards = buildCards(ctx);
  const dir = path.join(cardsDir, set.dir);
  mkdirSync(dir, { recursive: true });
  const seen = new Set();
  const out = [];
  for (const c of cards) {
    if (seen.has(c.file)) throw new Error(`duplicate card file name: ${c.file}`);
    seen.add(c.file);
    const want = expectedWidth(c.id);
    if (want != null && c.w !== want) throw new Error(`${c.id}: width ${c.w}, expected ${want}`);
    const svg = await c.svg();
    const where = `${set.dir}/${c.file}`;
    validateSvg(svg, where, { isStatic: set.isStatic });
    writeFileSync(path.join(dir, c.file), svg);
    files += 1;
    totalBytes += Buffer.byteLength(svg);
    out.push({ id: c.id, file: c.file, w: c.w, h: c.h, alt: c.alt, href: c.href || null, label: c.label || null, bytes: Buffer.byteLength(svg) });
  }
  built[set.dir] = out;
}

const fileList = (dir) => built[dir].map((c) => c.file).join();
for (const dir of ['dark', 'static/light', 'static/dark']) {
  if (fileList('light') !== fileList(dir)) throw new Error(`card list for ${dir} differs from light`);
}
// static cards must agree with the animated cards on size, alt text and links
for (const dir of ['static/light', 'static/dark']) {
  built[dir].forEach((s, i) => {
    const a = built.light[i];
    if (s.w !== a.w || s.h !== a.h || s.alt !== a.alt || s.href !== a.href) {
      throw new Error(`static card ${dir}/${s.file} does not match its animated twin`);
    }
  });
}
const manifest = built.light.map((c, i) => ({
  id: c.id,
  alt: c.alt,
  light: c.file,
  dark: c.file,
  w: c.w,
  h: c.h,
  href: c.href,
  label: c.label,
  bytes: c.bytes + built.dark[i].bytes + built['static/light'][i].bytes + built['static/dark'][i].bytes,
}));

const readme = buildReadme({ config, manifest, isSample });
writeFileSync(path.join(repoRoot, 'README.md'), readme);
writePreview({ outFile: path.join(repoRoot, '.preview', 'index.html'), config, manifest, isSample });

// report
const dataLabel = isSample
  ? 'SAMPLE DATA (no profile/data/github.json - data cards carry a "Sample data" label)'
  : `fetched GitHub data (${data.fetchedAt}${data.method ? ', via ' + data.method : ''})`;
console.log(`[render] data: ${dataLabel}`);
for (const c of manifest) {
  console.log(
    `[render]   ${c.id.padEnd(28)} ${String(c.w + 'x' + c.h).padEnd(9)} ${(c.bytes / 1024).toFixed(1).padStart(6)} KB  ${c.light}`
  );
}
console.log(`[render] wrote ${files} valid SVG files (${(totalBytes / 1024).toFixed(1)} KB) to profile/cards/{light,dark,static/light,static/dark}/`);
console.log(`[render] wrote README.md (${manifest.length} images) and .preview/index.html`);
