// Stack card, 1280x420: 8 square tiles per row with logo + name, flipping in
// one by one. Logos come from simple-icons; missing ones use a line icon.

import { Card } from '../kit.mjs';
import { iconSvg, hasIcon } from '../icons.mjs';

export function buildStack(ctx) {
  const { config, theme: t } = ctx;
  const W = 1280;
  const H = 420;
  const DUR = 12.5;
  const items = (config.stack || []).slice(0, 32);
  const alt = `Stack card: ${items.length} tools as square tiles that flip in one by one: ${items
    .map((it) => it.name)
    .join(', ')}.`;
  const c = new Card({ id: 'stack', w: W, h: H, theme: t, dur: DUR, alt, static: ctx.static });
  c.file = 'stack.svg';
  const body = [c.heading('Stack', `${items.length} tools`)];

  const COLS = 8;
  const GAP = 16;
  const SIZE = 136;
  const rows = Math.ceil(items.length / COLS);
  const totalH = rows * SIZE + (rows - 1) * GAP;
  const startY = 82 + (306 - totalH) / 2;
  const startX = 40;

  items.forEach((it, i) => {
    const col = i % COLS;
    const row = Math.floor(i / COLS);
    const x = startX + col * (SIZE + GAP);
    const y = startY + row * (SIZE + GAP);
    if (!hasIcon(it.icon)) throw new Error(`stack icon "${it.icon}" (${it.name}) not found in simple-icons or line icons`);
    const nameSize = Math.min(16, (SIZE - 18) / (it.name.length * 0.6));
    const delay = 0.15 + i * 0.07;
    let inner = c.rect({ x, y, w: SIZE, h: SIZE, rx: 20, fill: t.tile });
    inner += iconSvg(it.icon, { x: x + (SIZE - 48) / 2, y: y + 25, size: 48, color: t.hot });
    inner += c.text(x + SIZE / 2, y + 108, it.name, {
      size: Math.round(nameSize * 10) / 10,
      weight: 700,
      anchor: 'middle',
      fill: t.ink,
    });
    body.push(c.g(inner, { cls: c.anim('flip', delay) }));
  });

  c.body.push(c.frame(26), ...body);
  return c;
}
