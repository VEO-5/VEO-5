// Brand logos come from simple-icons. Anything simple-icons does not ship
// (LinkedIn, email) is drawn here as a simple line icon on the same 24x24 grid.

import * as simpleIcons from 'simple-icons';

const bySlug = new Map();
for (const key of Object.keys(simpleIcons)) {
  const v = simpleIcons[key];
  if (v && typeof v === 'object' && typeof v.slug === 'string' && typeof v.path === 'string') {
    bySlug.set(v.slug, v);
  }
}

export const LINE_ICONS = {
  linkedin: (color) =>
    `<rect x="3.2" y="3.2" width="17.6" height="17.6" rx="4.2"/>` +
    `<circle cx="8.1" cy="8.3" r="1" fill="${color}" stroke="none"/>` +
    `<path d="M8.1 11.3v4.8"/>` +
    `<path d="M12 16.1v-4.8"/>` +
    `<path d="M12 13.5c0-1.35.95-2.3 2.15-2.3s2.15.95 2.15 2.3v2.6"/>`,
  mail: () =>
    `<rect x="3" y="5.2" width="18" height="13.6" rx="3.2"/>` +
    `<path d="M4.6 8.2 12 13.4l7.4-5.2"/>`,
};

// Returns SVG markup for an icon inside a size x size box at (x, y).
export function iconSvg(name, { x, y, size, color }) {
  const brand = bySlug.get(name);
  if (brand) {
    const s = size / 24;
    return `<path d="${brand.path}" transform="translate(${round2(x)} ${round2(y)}) scale(${round3(s)})" fill="${color}"/>`;
  }
  const line = LINE_ICONS[name];
  if (!line) throw new Error(`no icon for "${name}" (not in simple-icons and no line icon)`);
  const s = size / 24;
  return (
    `<g transform="translate(${round2(x)} ${round2(y)}) scale(${round3(s)})" fill="none" stroke="${color}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">` +
    line(color) +
    '</g>'
  );
}

export function hasIcon(name) {
  return bySlug.has(name) || Boolean(LINE_ICONS[name]);
}

export function iconTitle(name) {
  const brand = bySlug.get(name);
  if (brand) return brand.title;
  if (name === 'linkedin') return 'LinkedIn';
  if (name === 'mail') return 'Email';
  return name;
}

function round2(v) {
  return Math.round(v * 100) / 100;
}
function round3(v) {
  return Math.round(v * 1000) / 1000;
}
