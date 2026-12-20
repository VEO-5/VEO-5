// Header card, 1280x420.
// Left: the avatar redrawn as a 40x40 grid of rounded squares in 7 accent shades,
// plain background as empty squares. Right: the short name in a 5x7 pixel font on
// a contribution-style grid: random noise first, then the name lights up left to
// right and a soft light sweeps across it. Role + location underneath.

import { Card, mulberry32, num } from '../kit.mjs';

const PIXEL_FONT = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  J: ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['10010', '10010', '10010', '11111', '00010', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['01110', '10000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};

function pixelCells(text) {
  const cols = [];
  let x = 0;
  for (const ch of text.toUpperCase()) {
    const glyph = PIXEL_FONT[ch];
    if (!glyph) throw new Error(`headerName character "${ch}" is not in the 5x7 pixel font`);
    for (let gx = 0; gx < 5; gx++) {
      for (let gy = 0; gy < 7; gy++) {
        if (glyph[gy][gx] === '1') cols.push({ col: x + gx, row: gy });
      }
    }
    x += 6;
  }
  return { cells: cols, widthCols: Math.max(0, x - 1) };
}

export function buildHeader(ctx) {
  const { config, theme: t, photo } = ctx;
  const W = 1280;
  const H = 420;
  const DUR = 13;
  const name = config.headerName || 'EMMA';

  let subtitle = config.location || config.tagline || '';
  if (config.location && config.tagline) subtitle = `${config.tagline} / ${config.location}`;
  const alt = `Header card: ${name} in pixel squares beside a mosaic portrait of ${config.name}. ${config.role}${subtitle ? ', ' + subtitle : ''}.`;
  const c = new Card({ id: 'header', w: W, h: H, theme: t, dur: DUR, alt, static: ctx.static });
  c.file = 'header.svg';
  const body = [];

  // ---------- left: photo mosaic ----------
  const PN = photo.n;
  const PP = 10.2; // pitch
  const PC = 7.8; // cell
  const PR = 1.8;
  const photoW = (PN - 1) * PP + PC;
  const px0 = 42;
  const py0 = (H - photoW) / 2;
  c.addDef(`<rect id="pc" width="${PC}" height="${PC}" rx="${PR}"/>`);

  // one <use> per cell, each with its own pop; delays bucket to ~0.04s so the
  // ripple sweeps diagonally across the face. Class names are shared per bucket.
  const buckets = new Map();
  for (let i = 0; i < PN * PN; i++) {
    const col = i % PN;
    const row = Math.floor(i / PN);
    const shade = photo.cells[i];
    const fill = shade < 0 ? t.ramp[0] : t.photo[shade];
    const raw = 0.05 + ((col + row) / (2 * PN - 2)) * 1.05;
    const bucket = Math.round(raw / 0.05) * 0.05;
    if (!buckets.has(bucket)) buckets.set(bucket, []);
    buckets.get(bucket).push(
      c.use('pc', px0 + col * PP, py0 + row * PP, { fill, cls: c.anim('scalein', bucket) })
    );
  }
  for (const [, cells] of buckets) body.push(cells.join(''));

  // ---------- right: name board ----------
  const GCOLS = 27;
  const GROWS = 11;
  const NP = 24;
  const NC = 19;
  const NR = 4.6;
  const gridW = (GCOLS - 1) * NP + NC;
  const gridH = (GROWS - 1) * NP + NC;
  const boardX = 480 + (756 - gridW) / 2;
  const boardY = 40;
  const colX = (col) => boardX + col * NP;
  const rowY = (row) => boardY + row * NP;
  c.addDef(`<rect id="nc" width="${NC}" height="${NC}" rx="${NR}"/>`);

  // ghost grid (empty contribution squares) under everything
  let ghost = '';
  for (let r = 0; r < GROWS; r++) {
    for (let col = 0; col < GCOLS; col++) {
      ghost += c.use('nc', colX(col), rowY(r), { fill: t.ramp[0] });
    }
  }
  body.push(c.g(ghost, { cls: c.anim('fade', 0) }));

  // seeded noise: random contribution graph on the board
  const rng = mulberry32(5701);
  const noiseCols = Array.from({ length: GCOLS }, () => []);
  for (let r = 0; r < GROWS; r++) {
    for (let col = 0; col < GCOLS; col++) {
      const v = rng();
      if (v < 0.46) {
        const s = rng();
        const level = s < 0.42 ? 1 : s < 0.7 ? 2 : s < 0.88 ? 3 : 4;
        noiseCols[col].push({ row: r, fill: t.ramp[level] });
      }
    }
  }
  const nameStart = 1.5;
  const nameStep = 0.03;
  const colOrder = (col) => Math.max(0, Math.min(22, col - 2));
  const nameDelay = (col) => nameStart + colOrder(col) * nameStep;
  const nameEnd = nameDelay(GCOLS - 1) + 0.15;

  noiseCols.forEach((cells, col) => {
    if (!cells.length) return;
    const d = Math.round((0.05 + (col / (GCOLS - 1)) * 0.68 + rng() * 0.06) * 20) / 20;
    const extra = col > 24 ? 0.2 : 0;
    const out = nameStart + colOrder(col) * nameStep - 0.12 + extra;
    const cls = c.fxWindow('fade', d, out);
    const inner = cells.map((cell) => c.use('nc', colX(col), rowY(cell.row), { fill: cell.fill })).join('');
    body.push(c.g(inner, { cls }));
  });

  // the name itself: one group per board column, lighting up left to right
  const pix = pixelCells(name);
  const nameOriginCol = Math.floor((GCOLS - pix.widthCols) / 2);
  const nameOriginRow = Math.floor((GROWS - 7) / 2);
  const byCol = new Map();
  for (const cell of pix.cells) {
    const col = nameOriginCol + cell.col;
    const row = nameOriginRow + cell.row;
    if (!byCol.has(col)) byCol.set(col, []);
    byCol.get(col).push({ row });
  }
  const nameX = colX(nameOriginCol);
  const nameY = rowY(nameOriginRow);
  const nameW = (pix.widthCols - 1) * NP + NC;
  const nameH = 6 * NP + NC;

  // clip of the lit name (for the sweep) + the cells themselves
  let clipRects = '';
  const nameColsHtml = [];
  for (const [col, cells] of [...byCol.entries()].sort((a, b) => a[0] - b[0])) {
    let g = '';
    for (const cell of cells) {
      g += c.use('nc', colX(col), rowY(cell.row), { fill: t.hot });
      clipRects += `<rect x="${num(colX(col))}" y="${num(rowY(cell.row))}" width="${NC}" height="${NC}" rx="${NR}"/>`;
    }
    nameColsHtml.push(c.g(g, { cls: c.anim('scalein', nameDelay(col), { pop: 0.3 }) }));
  }
  body.push(nameColsHtml.join(''));

  c.addDef(`<clipPath id="nameClip">${clipRects}</clipPath>`);
  c.addDef(
    `<linearGradient id="sweepGrad" x1="0" y1="0" x2="1" y2="0">` +
      `<stop offset="0" stop-color="#FFFFFF" stop-opacity="0"/>` +
      `<stop offset="0.5" stop-color="#FFFFFF" stop-opacity="0.7"/>` +
      `<stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>` +
      `</linearGradient>`
  );
  const sweepW = 180;
  const sweepCls = c.fxSweep(Math.round((nameEnd + 0.05) * 20) / 20, 0.95, -sweepW, nameW + 40);
  body.push(
    c.g(
      `<rect x="${num(nameX)}" y="${num(nameY - 6)}" width="${sweepW}" height="${num(nameH + 12)}" fill="url(#sweepGrad)" class="${sweepCls}"/>`,
      { attrs: 'clip-path="url(#nameClip)"' }
    )
  );

  // role + location / tagline under the board
  const cx = boardX + gridW / 2;
  const roleSize = Math.min(25, 620 / (config.role.length * 0.6));
  const roleDelay = Math.round((nameEnd + 0.12) * 20) / 20;
  const subDelay = Math.round((roleDelay + 0.14) * 20) / 20;
  body.push(
    c.text(cx, boardY + gridH + 58, config.role, {
      size: roleSize,
      weight: 700,
      anchor: 'middle',
      delay: roleDelay,
    })
  );
  if (subtitle) {
    const subSize = Math.min(17, 600 / (subtitle.length * 0.6));
    body.push(
      c.text(cx, boardY + gridH + 90, subtitle, {
        size: subSize,
        fill: t.muted,
        anchor: 'middle',
        delay: subDelay,
      })
    );
  }

  c.body.push(c.frame(28), ...body);
  return c;
}
