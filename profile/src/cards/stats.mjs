// Stats card, half width 630x440: commits, PRs, issues, stars and repos as towers
// of stacked blocks that drop in, with the number on top. Heights use a log
// scale (7 blocks tall at the largest value) so small numbers still show.

import { Card } from '../kit.mjs';
import { fmtNum } from '../data.mjs';

export function buildStats(ctx) {
  const { theme: t, data, isSample } = ctx;
  const W = 630;
  const H = 440;
  const DUR = 13;
  const s = data.stats;
  const metrics = [
    { label: 'commits', value: s.commits },
    { label: 'PRs', value: s.pullRequests },
    { label: 'issues', value: s.issues },
    { label: 'stars', value: s.stars },
    { label: 'repos', value: s.repos },
  ];
  const alt = `Stats card${isSample ? ' (sample data)' : ''}: ${metrics
    .map((m) => `${fmtNum(m.value)} ${m.label}`)
    .join(', ')} in the last 12 months, shown as towers of stacked squares.`;
  const c = new Card({ id: 'stats', w: W, h: H, theme: t, dur: DUR, alt, static: ctx.static });
  c.file = 'stats.svg';
  const body = [c.heading('GitHub stats', isSample ? '' : 'last 12 months')];
  if (isSample) body.push(c.sampleBadge(W - 40, 32));

  const BASE = 348;
  const BW = 76;
  const BH = 28;
  const BG = 5;
  const MAXB = 7;
  const values = metrics.map((m) => Math.max(0, Number(m.value) || 0));
  const maxV = Math.max(1, ...values);

  metrics.forEach((m, i) => {
    const v = values[i];
    const cx = 40 + 55 + i * 110;
    const n = v <= 0 ? 1 : Math.max(1, Math.min(MAXB, Math.ceil((Math.log1p(v) / Math.log1p(maxV)) * MAXB)));
    const t0 = 0.15 + i * 0.09;
    let tower = '';
    for (let k = 0; k < n; k++) {
      const y = BASE - (k + 1) * BH - k * BG;
      const isTop = k === n - 1;
      const fill = v <= 0 ? t.ramp[0] : isTop ? t.hot : t.ramp[2];
      const dist = -Math.round(y - 48);
      tower += c.rect({
        x: cx - BW / 2,
        y,
        w: BW,
        h: BH,
        rx: 7,
        fill,
        cls: c.anim('drop', t0 + k * 0.075, { dist, pop: 0.44 }),
      });
    }
    const topY = BASE - n * BH - (n - 1) * BG;
    body.push(
      c.g(tower),
      c.text(cx, topY - 15, fmtNum(v), { size: 26, weight: 700, anchor: 'middle', delay: t0 + n * 0.075 + 0.06 }),
      c.text(cx, BASE + 34, m.label, { size: 15, fill: t.muted, anchor: 'middle', delay: 0.2 + i * 0.06 })
    );
  });

  // hairline under the towers (baseline)
  body.push(c.rect({ x: 40, y: BASE + 1, w: W - 80, h: 2, rx: 1, fill: t.border, cls: c.anim('growx', 0.05) }));

  c.body.push(c.frame(26), ...body);
  return c;
}
