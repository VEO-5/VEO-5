// Tiny SVG card kit: shapes, text (with subset JetBrains Mono), and looping CSS
// keyframe animations that live entirely inside each SVG.

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';
import { FONT_STACK, textWidth } from './theme.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const FONT_FILES = {
  400: path.join(here, '..', 'fonts', 'JetBrainsMono-Regular.ttf'),
  700: path.join(here, '..', 'fonts', 'JetBrainsMono-Bold.ttf'),
};
const fontBuffers = {};
const subsetCache = new Map();

async function subsetBase64(weight, chars) {
  const key = weight + '|' + chars;
  if (!subsetCache.has(key)) {
    if (!fontBuffers[weight]) fontBuffers[weight] = readFileSync(FONT_FILES[weight]);
    const buf = await subsetFont(fontBuffers[weight], chars, { targetFormat: 'woff2' });
    subsetCache.set(key, buf.toString('base64'));
  }
  return subsetCache.get(key);
}

export const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const num = (v) => String(Math.round(v * 100) / 100);
export const round = (v, p = 3) => Math.round(v * 10 ** p) / 10 ** p;

// Animation effects. hidden/visible are CSS transform + opacity pairs; every pair
// uses the same function list so the interpolation stays clean.
const EFFECTS = {
  pop: { pop: 0.34, ease: 'cubic-bezier(.2,.8,.3,1.25)', hidden: (o) => `translateY(6px) scale(.5)` },
  scalein: { pop: 0.32, ease: 'cubic-bezier(.2,.8,.3,1.2)', hidden: () => `translateY(0px) scale(.15)` },
  rise: { pop: 0.38, ease: 'cubic-bezier(.2,.7,.2,1)', hidden: () => `translateY(10px) scale(1)` },
  fade: { pop: 0.36, ease: 'ease-out', hidden: () => null },
  flip: { pop: 0.44, ease: 'cubic-bezier(.25,.8,.3,1.15)', hidden: () => `translateY(8px) scaleX(.04)` },
  growx: { pop: 0.42, ease: 'cubic-bezier(.3,.7,.2,1)', hidden: () => `translateX(0px) scaleX(0)`, origin: 'o-left' },
  growy: { pop: 0.36, ease: 'cubic-bezier(.3,.7,.2,1)', hidden: () => `translateY(0px) scaleY(0)`, origin: 'o-top' },
  pulse: { pop: 0.44, ease: 'cubic-bezier(.2,.8,.3,1.35)', hidden: () => `translateY(0px) scale(.35)` },
  drop: { pop: 0.42, ease: 'cubic-bezier(.25,.8,.3,1.1)', hidden: (o) => `translateY(${o.dist ?? -110}px) scale(.94)` },
};
const VISIBLE = {
  pop: 'translateY(0px) scale(1)',
  scalein: 'translateY(0px) scale(1)',
  rise: 'translateY(0px) scale(1)',
  fade: null,
  flip: 'translateY(0px) scaleX(1)',
  growx: 'translateX(0px) scaleX(1)',
  growy: 'translateY(0px) scaleY(1)',
  pulse: 'translateY(0px) scale(1)',
  drop: 'translateY(0px) scale(1)',
};

export class Card {
  constructor({ id, w, h, theme, dur = 13, alt = '', static: isStatic = false, tail = 1.8 }) {
    this.id = id;
    this.w = w;
    this.h = h;
    this.t = theme;
    this.dur = dur;
    // static: same card, finished state only, no CSS animations at all. Used for
    // the prefers-reduced-motion <source> variants in README.md.
    this.static = Boolean(isStatic);
    // tail = seconds reserved at the end of each loop for the clear + hidden gap
    this.tail = tail;
    this.holdEnd = round(dur - tail, 2);
    this.exit = 0.4;
    this.alt = alt;
    this.defs = [];
    this.body = [];
    this.ids = new Set();
    this.styles = [];
    this.keyframes = [];
    this.animMap = new Map();
    this.fxMap = new Map();
    this.drawMap = new Map();
    this.chars = new Set();
    this.weights = new Set();
    this.nAnim = 0;
    this.warnings = [];
  }

  // percent of a time (seconds) inside the loop
  pct(t) {
    return round((t / this.dur) * 100, 2);
  }

  uid(prefix = 'id') {
    let i = 0;
    let id = prefix;
    while (this.ids.has(id)) id = prefix + ++i;
    this.ids.add(id);
    return id;
  }

  addDef(s) {
    this.defs.push(s);
  }

  // Register a keyframe body under a fresh class name and return the class name.
  register(kind, body) {
    const cls = 'k' + ++this.nAnim;
    this.keyframes.push(`@keyframes ${cls}{${body}}`);
    this.styles.push(`.${cls}{animation-name:${cls}}`);
    return cls;
  }

  // Looping build -> hold -> clear animation. Visible (base style) when motion is reduced.
  anim(effect, delay = 0, opts = {}) {
    if (this.static) return '';
    const def = EFFECTS[effect];
    if (!def) throw new Error(`unknown effect ${effect}`);
    const d = round(Math.max(0, delay), 2);
    const pop = opts.pop ?? def.pop;
    const key = [effect, d, pop, opts.dist ?? ''].join('|');
    if (this.animMap.has(key)) return this.animMap.get(key);
    const hidden = def.hidden(opts);
    const visible = VISIBLE[effect];
    const hf = hidden == null ? 'opacity:0' : `opacity:0;transform:${hidden}`;
    const vf = visible == null ? 'opacity:1' : `opacity:1;transform:${visible}`;
    const ease = def.ease;
    const end = Math.min(d + pop, this.holdEnd - 0.25);
    const hid = this.holdEnd + this.exit;
    let body = '';
    if (d > 0) {
      body += `0%{${hf}}${this.pct(d)}%{${hf};animation-timing-function:${ease}}`;
    } else {
      body += `0%{${hf};animation-timing-function:${ease}}`;
    }
    body += `${this.pct(end)}%{${vf}}`;
    body += `${this.pct(this.holdEnd)}%{${vf};animation-timing-function:cubic-bezier(.45,0,.9,.6)}`;
    body += `${this.pct(hid)}%{${hf}}100%{${hf}}`;
    const cls = this.register('anim', body);
    const classes = ['anim', cls, def.origin].filter(Boolean).join(' ');
    if (d + pop > this.holdEnd - 0.3) {
      this.warnings.push(`delay ${d} + pop ${pop} runs past hold end ${this.holdEnd} (${effect})`);
    }
    this.animMap.set(key, classes);
    return classes;
  }

  // Transient layer: pops in at `delay`, disappears at `out`, stays hidden to the end.
  // Base opacity is 0, so with prefers-reduced-motion it is simply never shown.
  fxWindow(effect, delay, out, opts = {}) {
    if (this.static) return 'fx';
    const def = EFFECTS[effect] || EFFECTS.fade;
    const d = round(Math.max(0, delay), 2);
    const o = round(out, 2);
    const pop = opts.pop ?? def.pop;
    const exit = opts.exit ?? 0.22;
    const key = ['w', effect, d, o, pop, exit, opts.dist ?? ''].join('|');
    if (this.fxMap.has(key)) return this.fxMap.get(key);
    if (o <= d + pop + 0.02) this.warnings.push(`fxWindow out ${o} too early for delay ${d}`);
    const hidden = def.hidden(opts);
    const visible = VISIBLE[effect];
    const hf = hidden == null ? 'opacity:0' : `opacity:0;transform:${hidden}`;
    const vf = visible == null ? 'opacity:1' : `opacity:1;transform:${visible}`;
    let body = '';
    if (d > 0) body += `0%{${hf}}${this.pct(d)}%{${hf};animation-timing-function:${def.ease}}`;
    else body += `0%{${hf};animation-timing-function:${def.ease}}`;
    body += `${this.pct(d + pop)}%{${vf}}`;
    body += `${this.pct(o)}%{${vf};animation-timing-function:ease-in}`;
    body += `${this.pct(o + exit)}%{${hf}}100%{${hf}}`;
    const cls = this.register('fx', body);
    const classes = ['fx', cls, def.origin].filter(Boolean).join(' ');
    this.fxMap.set(key, classes);
    return classes;
  }

  // One-shot light sweep: a band translated across its parent between delay and delay+sweep.
  fxSweep(delay, sweep, fromX, toX) {
    if (this.static) return 'fx';
    const d = round(delay, 2);
    const key = ['s', d, sweep, fromX, toX].join('|');
    if (this.fxMap.has(key)) return this.fxMap.get(key);
    const mid = round(d + sweep / 2, 2);
    const end = round(d + sweep, 2);
    const body =
      `0%{opacity:0;transform:translateX(${num(fromX)}px)}` +
      `${this.pct(d)}%{opacity:0;transform:translateX(${num(fromX)}px)}` +
      `${this.pct(mid)}%{opacity:1;transform:translateX(${num((fromX + toX) / 2)}px)}` +
      `${this.pct(end)}%{opacity:0;transform:translateX(${num(toX)}px)}100%{opacity:0;transform:translateX(${num(toX)}px)}`;
    const cls = this.register('fx', body);
    const classes = `fx ${cls}`;
    this.fxMap.set(key, classes);
    return classes;
  }

  // Stroke draw-on for a path/line of length `len` between delay and delay+dur.
  // Uses .anim (visible at rest) so reduced motion shows the finished line.
  draw(delay, dur, len) {
    if (this.static) return '';
    const d = round(delay, 2);
    const key = ['d', d, dur, len].join('|');
    if (this.drawMap.has(key)) return this.drawMap.get(key);
    const L = num(len);
    const body =
      `0%{opacity:1;stroke-dasharray:${L} ${L};stroke-dashoffset:${L}}` +
      `${this.pct(d)}%{opacity:1;stroke-dasharray:${L} ${L};stroke-dashoffset:${L};animation-timing-function:cubic-bezier(.35,.65,.2,1)}` +
      `${this.pct(d + dur)}%{opacity:1;stroke-dasharray:${L} ${L};stroke-dashoffset:0}` +
      `${this.pct(this.holdEnd)}%{opacity:1}` +
      `${this.pct(this.holdEnd + this.exit)}%{opacity:0}100%{opacity:0}`;
    const cls = this.register('draw', body);
    const classes = `anim ${cls}`;
    this.drawMap.set(key, classes);
    return classes;
  }

  // ---- primitives -------------------------------------------------------

  rect(o) {
    const { x, y, w, h, rx = 0, fill, opacity, stroke, sw, cls, attrs = '' } = o;
    let s = `<rect x="${num(x)}" y="${num(y)}" width="${num(w)}" height="${num(h)}"`;
    if (rx) s += ` rx="${num(rx)}"`;
    s += ` fill="${fill}"`;
    if (opacity != null) s += ` opacity="${num(opacity)}"`;
    if (stroke) s += ` stroke="${stroke}" stroke-width="${num(sw ?? 1)}"`;
    if (cls) s += ` class="${cls}"`;
    if (attrs) s += ` ${attrs}`;
    return s + '/>';
  }

  // Use a <use> reference to a defs rect (keeps big grids small).
  use(id, x, y, o = {}) {
    const { fill, cls, attrs = '' } = o;
    let s = `<use href="#${id}" x="${num(x)}" y="${num(y)}" fill="${fill}"`;
    if (cls) s += ` class="${cls}"`;
    if (attrs) s += ` ${attrs}`;
    return s + '/>';
  }

  g(inner, o = {}) {
    const { cls, attrs = '' } = o;
    let s = '<g';
    if (cls) s += ` class="${cls}"`;
    if (attrs) s += ` ${attrs}`;
    return `${s}>${inner}</g>`;
  }

  charsFor(s, weight) {
    for (const ch of String(s)) this.chars.add(ch);
    this.weights.add(String(weight));
  }

  // Text element. Pass delay (seconds) to animate it in with `effect`.
  text(x, y, s, o = {}) {
    const {
      size = 16,
      weight = 400,
      fill = this.t.ink,
      anchor = 'start',
      opacity,
      delay,
      effect = 'rise',
      cls = '',
      pop,
      attrs = '',
    } = o;
    this.charsFor(s, weight);
    let classes = 'txt';
    if (delay != null) {
      const a = this.anim(effect, delay, { pop });
      if (a) classes += ' ' + a;
    }
    if (cls) classes += ' ' + cls;
    let out = `<text class="${classes}" x="${num(x)}" y="${num(y)}" font-size="${num(size)}" font-weight="${weight}" fill="${fill}"`;
    if (anchor !== 'start') out += ` text-anchor="${anchor}"`;
    if (opacity != null) out += ` opacity="${num(opacity)}"`;
    if (attrs) out += ` ${attrs}`;
    return out + `>${esc(s)}</text>`;
  }

  // Card background + border.
  frame(rx = 26) {
    return (
      `<rect x="1" y="1" width="${this.w - 2}" height="${this.h - 2}" rx="${rx}" fill="${this.t.bg}"/>` +
      `<rect x="1.5" y="1.5" width="${this.w - 3}" height="${this.h - 3}" rx="${rx - 0.5}" fill="none" stroke="${this.t.border}" stroke-width="2"/>`
    );
  }

  // Small "Sample data" pill, drawn top-right.
  sampleBadge(right = this.w - 40, top = 32) {
    if (this._sampleAdded) return '';
    this._sampleAdded = true;
    const label = 'Sample data';
    const tw = textWidth(label, 14);
    const w = tw + 46;
    const x = right - w;
    const h = 30;
    return (
      `<rect x="${num(x)}" y="${num(top)}" width="${num(w)}" height="${h}" rx="9" fill="${this.t.ramp[0]}" stroke="${this.t.border}" stroke-width="1.5"/>` +
      `<rect x="${num(x + 12)}" y="${num(top + 10)}" width="10" height="10" rx="2.5" fill="${this.t.ramp[3]}"/>` +
      this.text(x + 31, top + 20, label, { size: 14, fill: this.t.muted })
    );
  }

  // Shared section heading: accent square + title (+ optional right-side note).
  heading(label, right = '') {
    let s = this.rect({ x: 40, y: 34, w: 16, h: 16, rx: 4, fill: this.t.hot, cls: this.anim('scalein', 0.05) });
    s += this.text(66, 54, label, { size: 26, weight: 700, delay: 0.1 });
    if (right) s += this.text(this.w - 40, 52, right, { size: 14, fill: this.t.muted, anchor: 'end', delay: 0.2 });
    return s;
  }

  // ---- output -----------------------------------------------------------

  async svg() {
    if (this.warnings.length) {
      throw new Error(`card ${this.id}: ${this.warnings.join('; ')}`);
    }
    const chars = [...this.chars].sort().join('') || ' ';
    let fontCss = '';
    for (const w of ['400', '700']) {
      if (!this.weights.has(w)) continue;
      const b64 = await subsetBase64(w, chars);
      fontCss += `@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:${w};src:url(data:font/woff2;base64,${b64}) format('woff2')}`;
    }
    const d = this.dur;
    const css = this.static
      ? [fontCss, `.txt{font-family:${FONT_STACK}}`, '.fx{opacity:0}'].join('\n')
      : [
          fontCss,
          `.txt{font-family:${FONT_STACK}}`,
          `.anim{animation-duration:${d}s;animation-iteration-count:infinite;animation-fill-mode:both;animation-timing-function:linear;transform-box:fill-box;transform-origin:center}`,
          `.fx{animation-duration:${d}s;animation-iteration-count:infinite;animation-fill-mode:both;animation-timing-function:linear;opacity:0;transform-box:fill-box;transform-origin:center}`,
          `.o-left{transform-origin:left center}`,
          `.o-top{transform-origin:center top}`,
          ...this.styles,
          ...this.keyframes,
          '@media (prefers-reduced-motion:reduce){.anim,.fx{animation:none!important}}',
        ].join('\n');
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" width="${this.w}" height="${this.h}" viewBox="0 0 ${this.w} ${this.h}" role="img" aria-label="${esc(this.alt)}">` +
      `<title>${esc(this.alt)}</title>` +
      `<defs>${this.defs.join('')}</defs>` +
      `<style><![CDATA[\n${css}\n]]></style>` +
      this.body.join('') +
      '</svg>'
    );
  }
}

// Format a hex colour with alpha (returns rgba())
export function rgba(hex, alpha) {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

// Deterministic PRNG so generated cards never churn between runs.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
