// Languages card, half width 630x440: a 10x10 grid where every square is 1%,
// filling in square by square, with a legend of the top languages (+ Other).

import { Card } from '../kit.mjs';
import { computeLanguages } from '../data.mjs';

export function buildLanguages(ctx) {
  const { theme: t, data, isSample } = ctx;
  const W = 630;
  const H = 440;
  const DUR = 14;
  const { items, squares } = computeLanguages(data.languages);
  const legend = items.length
    ? items
    : [{ name: 'No language data', squares: 100, pct: 100, colorIndex: 8 }];
  const cells = items.length ? squares : Array(100).fill(0);
  const alt = `Languages card${isSample ? ' (sample data)' : ''}: ${legend
    .map((it) => `${it.name} ${it.pct}%`)
    .join(', ')}. Each square in the 10 by 10 grid is one percent.`;
  const c = new Card({ id: 'languages', w: W, h: H, theme: t, dur: DUR, alt, static: ctx.static });
  c.file = 'languages.svg';
  const body = [c.heading('Languages', isSample ? '' : 'by code size')];
  if (isSample) body.push(c.sampleBadge(W - 40, 32));

  // 10x10 grid
  const CELL = 24;
  const PITCH = 30;
  const gx = 40;
  const gy = 92;
  c.addDef(`<rect id="lc" width="${CELL}" height="${CELL}" rx="6"/>`);
  for (let idx = 0; idx < 100; idx++) {
    const col = idx % 10;
    const row = Math.floor(idx / 10);
    const series = legend[Math.max(0, Math.min(legend.length - 1, cells[idx] ?? 0))];
    const fill = cells[idx] == null ? t.ramp[0] : t.lang[series.colorIndex];
    const raw = 0.2 + idx * 0.03;
    const bucket = Math.round(raw / 0.05) * 0.05;
    body.push(
      c.use('lc', gx + col * PITCH, gy + row * PITCH, { fill, cls: c.anim('pop', bucket, { pop: 0.32 }) })
    );
  }

  // legend
  const rows = legend.length;
  const rowH = 34;
  const lx = 376;
  const legendTop = gy + (294 - (rows * rowH - 6)) / 2;
  legend.forEach((it, i) => {
    const top = legendTop + i * rowH;
    const d = 0.25 + i * 0.07;
    body.push(
      c.rect({ x: lx, y: top, w: 14, h: 14, rx: 3.5, fill: t.lang[it.colorIndex], cls: c.anim('pop', d) }),
      c.text(lx + 24, top + 13, it.name, { size: 15, weight: 700, delay: d + 0.04 }),
      c.text(W - 40, top + 13, `${it.pct}%`, { size: 15, fill: t.muted, anchor: 'end', delay: d + 0.06 })
    );
  });

  c.body.push(c.frame(26), ...body);
  return c;
}
