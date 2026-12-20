// Footer card, 1280x210: "$ git push origin main", a bar of squares filling up,
// then "Everything up-to-date".

import { Card } from '../kit.mjs';
import { textWidth } from '../theme.mjs';

export function buildFooter(ctx) {
  const { theme: t } = ctx;
  const W = 1280;
  const H = 210;
  const DUR = 11;
  const alt = 'Footer card: $ git push origin main, a bar of squares filling up, then Everything up-to-date.';
  const c = new Card({ id: 'footer', w: W, h: H, theme: t, dur: DUR, alt, static: ctx.static, tail: 1.6 });
  c.file = 'footer.svg';
  const body = [];

  // command line
  const cmd = '$ git push origin main';
  body.push(
    c.text(48, 62, '$', { size: 22, weight: 700, fill: t.hot, delay: 0.05 }),
    c.text(48 + textWidth('$ ', 22), 62, 'git push origin main', { size: 22, weight: 700, delay: 0.1 }),
    c.text(W - 48, 60, 'origin/main', { size: 15, fill: t.muted, anchor: 'end', delay: 0.2 })
  );

  // progress bar of squares
  const N = 72;
  const CELL = 13;
  const PITCH = (W - 96 - CELL) / (N - 1);
  const barY = 96;
  c.addDef(`<rect id="fc" width="${CELL}" height="${CELL}" rx="3.4"/>`);
  let base = '';
  for (let i = 0; i < N; i++) base += c.use('fc', 48 + i * PITCH, barY, { fill: t.ramp[0] });
  body.push(c.g(base, { cls: c.anim('fade', 0) }));
  for (let i = 0; i < N; i++) {
    const raw = 0.5 + i * 0.025;
    const bucket = Math.round(raw / 0.05) * 0.05;
    body.push(
      c.use('fc', 48 + i * PITCH, barY, { fill: t.hot, cls: c.anim('scalein', bucket, { pop: 0.28 }) })
    );
  }

  // final line
  const doneDelay = 2.65;
  body.push(
    c.rect({ x: 48, y: 142, w: 16, h: 16, rx: 4.5, fill: t.hot, cls: c.anim('pop', doneDelay) }),
    c.text(76, 157, 'Everything up-to-date', { size: 24, weight: 700, delay: doneDelay + 0.08 })
  );

  c.body.push(c.frame(26), ...body);
  return c;
}
