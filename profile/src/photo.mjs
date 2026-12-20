// Turns profile/avatar.jpg into a 40x40 grid: plain background cells become
// "empty", face cells are ranked into 7 accent shades (0 = darkest, 6 = brightest).
//
// The crop is a square that holds the whole head (hairline, ears, chin) with a
// ring of background around it, so the face reads clearly at README size instead
// of filling the grid edge to edge. The GitHub avatar is a circle on dark
// corners, so when the four corners of the image are near-black we treat
// everything outside the inscribed circle as background too.

import sharp from 'sharp';

export const PHOTO_N = 40;

// Square crop on the 460x460 avatar: full head with margin above the hair,
// beside the ears and below the chin, so the face is ~58% of the grid's width
// and ~82% of its height instead of filling it edge to edge.
const CROP_AT_460 = { left: 66, top: 10, size: 326 };

async function cornerLuma(avatarPath, left, top, s = 6) {
  const { data, info } = await sharp(avatarPath)
    .extract({ left, top, width: s, height: s })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  let sum = 0;
  for (let i = 0; i < data.length; i += info.channels) {
    sum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  }
  return sum / (data.length / info.channels) / 255;
}

export async function buildPhotoGrid(avatarPath, opts = {}) {
  const meta = await sharp(avatarPath).metadata();
  const k = meta.width / 460;
  const crop = opts.crop || CROP_AT_460;
  const left = Math.max(0, Math.round(crop.left * k));
  const top = Math.max(0, Math.round(crop.top * k));
  const size = Math.min(Math.round(crop.size * k), meta.width - left, meta.height - top);
  const { data } = await sharp(avatarPath)
    .extract({ left, top, width: size, height: size })
    .resize(PHOTO_N, PHOTO_N, { kernel: 'lanczos3' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const N = PHOTO_N;
  const rgb = (i) => [data[i * 3] / 255, data[i * 3 + 1] / 255, data[i * 3 + 2] / 255];
  const lumSrgb = (i) => {
    const [r, g, b] = rgb(i);
    return 0.299 * r + 0.587 * g + 0.114 * b;
  };
  const chroma = (i) => {
    const [r, g, b] = rgb(i);
    return Math.max(r, g, b) - Math.min(r, g, b);
  };

  // Is the source a circular avatar (dark corners outside an inscribed circle)?
  let circular = false;
  if (opts.forceCircular != null) {
    circular = Boolean(opts.forceCircular);
  } else {
    const s = Math.max(4, Math.round(6 * k));
    const corners = await Promise.all([
      cornerLuma(avatarPath, 1, 1, s),
      cornerLuma(avatarPath, meta.width - s - 1, 1, s),
      cornerLuma(avatarPath, 1, meta.height - s - 1, s),
      cornerLuma(avatarPath, meta.width - s - 1, meta.height - s - 1, s),
    ]);
    circular = Math.max(...corners) < 0.3;
  }

  // Cells whose centre falls outside the inscribed circle are background.
  const outside = new Uint8Array(N * N);
  if (circular) {
    const cx = meta.width / 2;
    const cy = meta.height / 2;
    const radius = Math.min(meta.width, meta.height) / 2 - 0.5;
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const px = left + ((c + 0.5) * size) / N;
        const py = top + ((r + 0.5) * size) / N;
        if (Math.hypot(px - cx, py - cy) > radius) outside[r * N + c] = 1;
      }
    }
  }

  // Plain backdrop detection: neutral, slightly cool and not dark. The studio
  // grey behind the head runs from ~0.4 luma at the top to ~0.7 lower down, so
  // this is a range rather than one colour. The white shirt is neutral and cool
  // too, so it empties out with the backdrop - leaving just the head and neck.
  // A plain backdrop in another colour is still caught by matching the sampled
  // top-border colour.
  const topRef = [];
  for (let c = 0; c < N; c++) {
    if (outside[c]) continue;
    const [r, g, b] = rgb(c);
    if (lumSrgb(c) > 0.25) topRef.push([r, g, b]);
  }
  topRef.sort((a, b) => a[0] + a[1] + a[2] - (b[0] + b[1] + b[2]));
  const bgRef = topRef.length ? topRef[Math.floor(topRef.length / 2)] : null;
  const lightBackdrop = (i) => {
    const [r, g, b] = rgb(i);
    const l = lumSrgb(i);
    if (l > 0.30 && chroma(i) < 0.17 && b >= r - 0.03) return true;
    return (
      bgRef != null &&
      Math.abs(r - bgRef[0]) < 0.055 &&
      Math.abs(g - bgRef[1]) < 0.055 &&
      Math.abs(b - bgRef[2]) < 0.055
    );
  };
  const backdropLike = (i) => outside[i] === 1 || lightBackdrop(i);

  // Flood fill from every border cell that looks like backdrop.
  const empty = new Uint8Array(N * N);
  const queue = [];
  const push = (i) => {
    if (!empty[i] && backdropLike(i)) {
      empty[i] = 1;
      queue.push(i);
    }
  };
  for (let c = 0; c < N; c++) {
    push(c);
    push((N - 1) * N + c);
  }
  for (let r = 0; r < N; r++) {
    push(r * N);
    push(r * N + N - 1);
  }
  while (queue.length) {
    const i = queue.pop();
    const row = Math.floor(i / N);
    const col = i % N;
    if (row > 0) push(i - N);
    if (row < N - 1) push(i + N);
    if (col > 0) push(i - 1);
    if (col < N - 1) push(i + 1);
  }

  // Keep only the largest connected face blob so stray corner artefacts vanish.
  {
    const seen = new Uint8Array(N * N);
    let best = [];
    for (let start = 0; start < N * N; start++) {
      if (empty[start] || seen[start]) continue;
      const comp = [];
      const stack = [start];
      seen[start] = 1;
      while (stack.length) {
        const i = stack.pop();
        comp.push(i);
        const row = Math.floor(i / N);
        const col = i % N;
        const next = [];
        if (row > 0) next.push(i - N);
        if (row < N - 1) next.push(i + N);
        if (col > 0) next.push(i - 1);
        if (col < N - 1) next.push(i + 1);
        for (const j of next) {
          if (!empty[j] && !seen[j]) {
            seen[j] = 1;
            stack.push(j);
          }
        }
      }
      if (comp.length > best.length) best = comp;
    }
    const keep = new Uint8Array(N * N);
    for (const i of best) keep[i] = 1;
    for (let i = 0; i < N * N; i++) if (!empty[i] && !keep[i]) empty[i] = 1;
  }

  // Rank face cells by perceived brightness and split into 7 equal bands.
  const face = [];
  for (let i = 0; i < N * N; i++) {
    if (empty[i]) continue;
    const [r, g, b] = rgb(i).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    face.push({ i, L: 0.2126 * r + 0.7152 * g + 0.0722 * b });
  }
  face.sort((a, b) => a.L - b.L);
  const cells = new Int8Array(N * N).fill(-1);
  face.forEach((cell, rank) => {
    cells[cell.i] = Math.min(6, Math.floor((rank / face.length) * 7));
  });

  const emptyCount = cells.reduce((n, v) => n + (v < 0 ? 1 : 0), 0);
  const used = new Set([...cells].filter((v) => v >= 0));
  return { n: N, cells, emptyCount, shadesUsed: used.size, circular };
}
