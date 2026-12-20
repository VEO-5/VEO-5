// Palettes for the two themes. Every card is drawn once per theme.

export const THEMES = {
  light: {
    mode: 'light',
    bg: '#FBF3EC',
    border: '#EAD3CC',
    ink: '#1E0B0C',
    muted: '#7A5E5A',
    // contribution squares, empty -> full
    ramp: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10'],
    // the loudest accent used for highlights
    hot: '#E1141A',
    // subtle inset panel (chips, tiles, icon wells)
    tile: '#F3E6DF',
    // git graph rails
    rail: '#F08A80',
    // 7 accent shades for the photo mosaic, darkest -> brightest
    photo: ['#6B090D', '#8C0B10', '#B00E15', '#D61219', '#E93F3B', '#F27C73', '#F9BDB6'],
    // language series (0..7) + neutral "Other"
    lang: ['#E1141A', '#9A0B10', '#F08A80', '#7A0A0E', '#F7C6BF', '#C91219', '#EE6A60', '#E9B7AF', '#EAD3CC'],
    // language dot colours for project cards
    languageDot: {
      TypeScript: '#3178C6',
      JavaScript: '#D9B60A',
      Python: '#3776AB',
      HTML: '#E34F26',
      CSS: '#663399',
      Shell: '#4EAA25',
      PLpgSQL: '#336791',
    },
  },
  dark: {
    mode: 'dark',
    bg: '#140A0B',
    border: '#2E1A1C',
    ink: '#FBF3EC',
    muted: '#A98F8B',
    ramp: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E'],
    hot: '#FF5A5E',
    tile: '#211011',
    rail: '#9A1218',
    photo: ['#4A0A0E', '#700B11', '#9C0E15', '#CC1219', '#F01B22', '#FF5A5C', '#FF9A94'],
    lang: ['#FF5A5E', '#9A1218', '#FF9F9C', '#E1141A', '#FFC2BE', '#C91219', '#FF7A80', '#7A0F15', '#2E1A1C'],
    languageDot: {
      TypeScript: '#5B9BEA',
      JavaScript: '#F7DF1E',
      Python: '#5B9BE0',
      HTML: '#F0704A',
      CSS: '#A97BEA',
      Shell: '#7BC96F',
      PLpgSQL: '#5B8FC7',
    },
  },
};

export const FONT_STACK = "'JetBrains Mono', ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace";

// JetBrains Mono advance width (600/1000 em) — monospace, so text width is exact.
export function textWidth(str, size) {
  return String(str).length * size * 0.6;
}
