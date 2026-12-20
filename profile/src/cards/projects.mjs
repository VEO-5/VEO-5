// Projects heading card (1280x96) + one half-width card (630x226) per repo:
// repo name, description, language dot and tags. Each project card is linked
// from README.md (SVG images cannot carry links themselves).

import { Card } from '../kit.mjs';
import { textWidth } from '../theme.mjs';

export const slugify = (s) =>
  String(s)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

function wrap(text, size, maxW) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? cur + ' ' + w : w;
    if (textWidth(next, size) <= maxW) cur = next;
    else {
      if (cur) lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

export function buildProjectsHeading(ctx, count) {
  const { theme: t } = ctx;
  const W = 1280;
  const H = 96;
  const DUR = 11;
  const alt = `Projects heading card: ${count} selected repositories.`;
  const c = new Card({ id: 'projects-heading', w: W, h: H, theme: t, dur: DUR, alt, static: ctx.static });
  c.file = 'projects-heading.svg';
  c.body.push(
    c.frame(22),
    c.rect({ x: 46, y: 39, w: 18, h: 18, rx: 5, fill: t.hot, cls: c.anim('scalein', 0.05) }),
    c.text(78, 59, 'Projects', { size: 28, weight: 700, delay: 0.1 }),
    c.text(W - 46, 57, 'selected repositories', { size: 15, fill: t.muted, anchor: 'end', delay: 0.2 })
  );
  return c;
}

export function buildProjectCards(ctx) {
  const { config, theme: t } = ctx;
  const cards = [];
  (config.projects || []).forEach((p, i) => {
    const W = 630;
    const H = 226;
    const DUR = 11;
    const slug = slugify(p.name);
    const alt = `Project card: ${p.name}. ${p.description} Main language ${p.language}. Tags: ${(p.tags || []).join(', ')}. Opens ${p.url}`;
    const c = new Card({ id: `project-${slug}`, w: W, h: H, theme: t, dur: DUR, alt, static: ctx.static });
    c.file = `project-${slug}.svg`;
    c.href = p.url;
    c.label = p.name;
    const body = [];
    const PAD = 34;

    // top row: name + language dot
    const lang = p.language || '';
    const langSize = 15;
    const langW = lang ? textWidth(lang, langSize) : 0;
    const dotW = lang ? 12 + 8 : 0;
    const nameMax = W - PAD * 2 - langW - dotW - 18;
    const nameSize = Math.max(16, Math.min(25, Math.floor((nameMax / (p.name.length * 0.6)) * 2) / 2));
    if (nameSize < 18) c.warnings.push(`project name too long: ${p.name}`);
    body.push(c.text(PAD, 64, p.name, { size: nameSize, weight: 700, delay: 0.1 }));
    if (lang) {
      const dotColor = (t.languageDot && t.languageDot[lang]) || t.ramp[2];
      body.push(
        c.rect({ x: W - PAD - langW - 8 - 12, y: 62 - 11, w: 12, h: 12, rx: 3.2, fill: dotColor, cls: c.anim('pop', 0.34) }),
        c.text(W - PAD, 62, lang, { size: langSize, fill: t.muted, anchor: 'end', delay: 0.3 })
      );
    }

    // description (fits in at most two lines; shrinks slightly if needed)
    const descMaxW = W - PAD * 2;
    let descSize = 17;
    let lines = wrap(p.description, descSize, descMaxW);
    while (lines.length > 2 && descSize > 14) {
      descSize -= 1;
      lines = wrap(p.description, descSize, descMaxW);
    }
    if (lines.length > 2) c.warnings.push(`project description needs more than 2 lines: ${p.name}`);
    lines.slice(0, 2).forEach((line, k) => {
      body.push(
        c.text(PAD, 108 + k * 26, line, { size: descSize, fill: t.muted, delay: 0.22 + k * 0.1 })
      );
    });

    // tags as small square-ish chips flipping in
    let tx = PAD;
    const tagTop = 168;
    const tagH = 30;
    let tagSize = 14;
    const chipsW = (size) =>
      (p.tags || []).reduce((s, tag) => s + textWidth(tag, size) + 26, 0) + Math.max(0, (p.tags || []).length - 1) * 10;
    while (chipsW(tagSize) > descMaxW && tagSize > 11) tagSize -= 1;
    if (chipsW(tagSize) > descMaxW) c.warnings.push(`project tags do not fit: ${p.name}`);
    (p.tags || []).forEach((tag, j) => {
      const tw = textWidth(tag, tagSize);
      const cw = tw + 26;
      const delay = 0.52 + j * 0.09;
      const inner =
        c.rect({ x: tx, y: tagTop, w: cw, h: tagH, rx: 9, fill: t.ramp[0] }) +
        c.text(tx + 13, tagTop + 20, tag, { size: tagSize, fill: t.ink });
      body.push(c.g(inner, { cls: c.anim('flip', delay) }));
      tx += cw + 10;
    });

    c.body.push(c.frame(24), ...body);
    cards.push(c);
  });
  return cards;
}
