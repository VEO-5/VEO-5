// About card: a `git log --graph` panel. One line per "commit message" from
// config.about (newest first): short hash derived from the text, message, date.
// The newest line carries (HEAD -> main); a branch rail draws down as the
// commits appear.

import { createHash } from 'node:crypto';
import { Card, num } from '../kit.mjs';
import { textWidth } from '../theme.mjs';


export function buildAbout(ctx) {
  const { config, theme: t } = ctx;
  const W = 1280;
  const H = 420;
  const DUR = 12;
  const items = config.about || [];
  const alt = `About card: git log --graph with ${items.length} commits, newest first: ${items
    .map((it, i) => `${it.message} (${it.date})${i === 0 ? ' [HEAD -> main]' : ''}`)
    .join('; ')}.`;
  const c = new Card({ id: 'about', w: W, h: H, theme: t, dur: DUR, alt, static: ctx.static });
  c.file = 'about.svg';
  const body = [];

  // window chrome
  const chrome = [
    { x: 48, fill: t.ramp[2], d: 0.0 },
    { x: 68, fill: t.ramp[3], d: 0.05 },
    { x: 88, fill: t.hot, d: 0.1 },
  ];
  for (const b of chrome) {
    body.push(c.rect({ x: b.x, y: 42, w: 12, h: 12, rx: 3, fill: b.fill, cls: c.anim('scalein', b.d) }));
  }
  body.push(
    c.text(116, 54, 'git log --graph --profile', { size: 18, weight: 700, fill: t.muted, delay: 0.1 }),
    c.text(W - 48, 54, 'about / commit messages', { size: 15, fill: t.muted, anchor: 'end', delay: 0.2 })
  );

  const n = Math.max(items.length, 1);
  const gap = Math.min(66, 219 / Math.max(1, n - 1));
  const top = 151;
  const yc = (k) => top + k * gap;
  const mainX = 80;
  const branchX = 118;
  const useBranch = n >= 3;
  const commitDelay = (k) => Math.round((0.15 + k * 0.72) * 100) / 100;

  // main rail segments (behind the nodes)
  for (let k = 0; k < n - 1; k++) {
    const y1 = yc(k) + 10;
    const y2 = yc(k + 1) - 10;
    if (y2 - y1 < 2) continue;
    body.push(
      c.rect({
        x: mainX - 2,
        y: y1,
        w: 4,
        h: y2 - y1,
        rx: 2,
        fill: t.rail,
        cls: c.anim('growy', commitDelay(k) + 0.22),
      })
    );
  }

  // branch rail: leaves the newest commit, rests on commit 2 (index 1), merges at the last row
  if (useBranch) {
    const outPath = `M ${mainX + 9} ${num(yc(0))} C ${branchX - 2} ${num(yc(0))} ${branchX} ${num(yc(0) + 9)} ${branchX} ${num(yc(0) + 22)} L ${branchX} ${num(yc(1) - 11)}`;
    body.push(
      `<path d="${outPath}" fill="none" stroke="${t.rail}" stroke-width="4" stroke-linecap="round" class="${c.draw(commitDelay(0) + 0.28, 0.46, 120)}"/>`
    );
    const last = n - 1;
    const inPath = `M ${branchX} ${num(yc(1) + 11)} L ${branchX} ${num(yc(last) - 30)} C ${branchX} ${num(yc(last) - 12)} ${mainX + 14} ${num(yc(last) - 10)} ${mainX + 9} ${num(yc(last))}`;
    const inLen = Math.abs(yc(last) - 30 - (yc(1) + 11)) + 40;
    body.push(
      `<path d="${inPath}" fill="none" stroke="${t.rail}" stroke-width="4" stroke-linecap="round" class="${c.draw(commitDelay(1) + 0.26, 1.2, inLen)}"/>`
    );
  }

  // commits
  items.forEach((it, k) => {
    const cy = yc(k);
    const gk = commitDelay(k);
    const nodeX = useBranch && k === 1 ? branchX : mainX;
    body.push(
      c.rect({ x: nodeX - 9, y: cy - 9, w: 18, h: 18, rx: 5, fill: t.hot, cls: c.anim('pop', gk) })
    );

    const hash = createHash('sha1').update(it.message).digest('hex').slice(0, 7);
    const hashSize = 18;
    const msgSize = 21;
    const hashX = 168;
    const msgX = hashX + textWidth(hash, hashSize) + 18;
    const headText = k === 0 ? '(HEAD -> main)' : '';
    const dateW = textWidth(it.date, 17);
    const headW = headText ? textWidth(headText, msgSize) + 12 : 0;
    const avail = W - 48 - dateW - 26 - msgX - headW;
    const size = Math.max(14, Math.min(msgSize, Math.floor((avail / (it.message.length * 0.6)) * 2) / 2));
    if (size < 15) c.warnings.push(`about message too long for one line: "${it.message}"`);

    body.push(
      c.text(hashX, cy + 6, hash, { size: hashSize, weight: 700, fill: t.hot, delay: gk + 0.05 }),
      c.text(msgX, cy + 7, it.message, { size, weight: 700, fill: t.ink, delay: gk + 0.12 })
    );
    if (headText) {
      body.push(
        c.text(msgX + textWidth(it.message, size) + 12, cy + 7, headText, {
          size,
          weight: 700,
          fill: t.hot,
          delay: gk + 0.2,
        })
      );
    }
    body.push(
      c.text(W - 48, cy + 6, it.date, { size: 17, fill: t.muted, anchor: 'end', delay: gk + 0.18 })
    );
  });

  c.body.push(c.frame(26), ...body);
  return c;
}
