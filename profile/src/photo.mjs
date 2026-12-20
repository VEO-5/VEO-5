// Turns profile/avatar.jpg into a 40x40 grid: plain background cells become
// "empty", face cells are ranked into 7 accent shades (0 = darkest, 6 = brightest).

import sharp from 'sharp';

export const PHOTO_N = 40;

// Square crop on the 460x460 GitHub avatar: hair line to chin, face centred.
const CROP_AT_460 = { left: 92, top: 32, size: 270 };

export async function buildPhotoGrid(avatarPath) {
  const meta = await sharp(avatarPath).metadata();
  const k = meta.width / 460;
  const left = Math.round(CROP_AT_460.left * k);
  const top = Math.round(CROP_AT_460.top * k);
  const size = Math.round(CROP_AT_460.size * k);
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
  // Bluish studio grey (and the white shirt, which reads as backdrop here).
  const lightBackdrop = (i) => {
    const [r, , b] = rgb(i);
    return lumSrgb(i) > 0.5 && chroma(i) < 0.15 && b >= r - 0.02;
  };
  // Dark arcs in the top corners of the circular GitHub avatar.
  const darkCorner = (i) => {
    const row = Math.floor(i / N);
    const col = i % N;
    return lumSrgb(i) < 0.34 && row < 10 && (col < 10 || col > N - 11);
  };
  const backdropLike = (i) => lightBackdrop(i) || darkCorner(i);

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
  return { n: N, cells, emptyCount, shadesUsed: used.size };
}
