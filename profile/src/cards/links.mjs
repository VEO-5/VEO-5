// Link buttons: four small cards (300x84), each wrapped in its own link in
// README.md, with the brand logo (simple-icons) or a simple line icon.

import { Card } from '../kit.mjs';
import { iconSvg, hasIcon } from '../icons.mjs';
import { slugify } from './projects.mjs';

export function buildLinks(ctx) {
  const { config, theme: t } = ctx;
  const cards = [];
  (config.links || []).forEach((link, i) => {
    const W = 300;
    const H = 84;
    const DUR = 10;
    const slug = slugify(link.label);
    const alt = `Link button: ${link.label}${link.handle ? ' (' + link.handle + ')' : ''}. Opens ${link.url}`;
    const c = new Card({ id: `link-${slug}`, w: W, h: H, theme: t, dur: DUR, alt, static: ctx.static });
    c.file = `link-${slug}.svg`;
    c.href = link.url;
    c.label = link.label;
    if (!hasIcon(link.icon)) throw new Error(`link icon "${link.icon}" (${link.label}) not found`);

    const d = 0.1 + i * 0.12;
    const inner =
      iconSvg(link.icon, { x: 24, y: 27, size: 30, color: t.hot }) +
      c.text(68, 49, link.label, { size: 20, weight: 700 }) +
      c.rect({ x: W - 40, y: 37, w: 10, h: 10, rx: 3, fill: t.ramp[2] });
    c.body.push(c.frame(20), c.g(inner, { cls: c.anim('pop', d) }));
    cards.push(c);
  });
  return cards;
}
