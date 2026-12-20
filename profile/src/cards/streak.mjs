// Streak card, 1280x420: the full year contribution graph (53 weeks), then the
// squares of the longest streak light up one day at a time. Beside it: total
// contributions, current streak and longest streak, with dates.

import { Card } from '../kit.mjs';
import { computeStreak, fmtNum, fmtRange } from '../data.mjs';
import { textWidth } from '../theme.mjs';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function buildStreak(ctx) {
  const { theme: t, data, isSample } = ctx;
  const W = 1280;
  const H = 420;
  const DUR = 14;
  const cal = data.calendar;
  const st = computeStreak(cal);
  const weeks = cal.weeks;
  const cols = weeks.length;
  const alt = `Contribution streak card${isSample ? ' (sample data)' : ''}: ${fmtNum(st.total)} contributions in the last year, ${
    st.current.length ? `current streak ${st.current.length} days (${fmtRange(st.current.start, st.current.end)})` : 'no current streak'
  }, longest streak ${st.longest.length} days${
    st.longest.length ? ` (${fmtRange(st.longest.start, st.longest.end)})` : ''
  }.`;
  const c = new Card({ id: 'streak', w: W, h: H, theme: t, dur: DUR, alt, static: ctx.static, tail: 1.6 });
  c.file = 'streak.svg';
  const body = [c.heading('Contribution streak', isSample ? '' : 'last 12 months')];
  if (isSample) body.push(c.sampleBadge(W - 40, 32));

  const CELL = 14;
  const PITCH = 17.2;
  const X0 = 44;
  const Y0 = 98;
  const gw = (cols - 1) * PITCH + CELL;
  const gh = 6 * PITCH + CELL;
  c.addDef(`<rect id="sc" width="${CELL}" height="${CELL}" rx="3.4"/>`);

  // graph cells, popping in as a wave from the top-left to the bottom-right
  const totalCells = cols * 7 - 1;
  for (let col = 0; col < cols; col++) {
    for (let row = 0; row < 7; row++) {
      const day = weeks[col][row];
      const x = X0 + col * PITCH;
      const y = Y0 + row * PITCH;
      const lvl = day.inRange === false ? 0 : Math.max(0, Math.min(4, day.level ?? 0));
      const raw = 0.1 + ((col * 7 + row) / totalCells) * 1.2;
      const bucket = Math.round(raw / 0.04) * 0.04;
      body.push(c.use('sc', x, y, { fill: t.ramp[lvl], cls: c.anim('pop', bucket, { pop: 0.3 }) }));
    }
  }

  // month labels under the columns
  let prevMonth = '';
  for (let col = 0; col < cols; col++) {
    const first = weeks[col].find((d) => d.inRange !== false);
    if (!first) continue;
    const m = first.date.slice(5, 7);
    if (m !== prevMonth && col <= cols - 3) {
      body.push(
        c.text(X0 + col * PITCH, Y0 + gh + 26, MONTHS[Number(m) - 1], {
          size: 13,
          fill: t.muted,
          delay: 0.3 + col * 0.02,
          effect: 'fade',
        })
      );
    }
    prevMonth = m;
  }

  // legend: Less [][][][][] More
  let lx = X0;
  const ly = Y0 + gh + 80;
  body.push(c.text(lx, ly + 12, 'Less', { size: 13, fill: t.muted, delay: 0.35 }));
  lx += textWidth('Less', 13) + 12;
  for (let k = 0; k < 5; k++) {
    body.push(
      c.rect({ x: lx + k * 20, y: ly, w: 14, h: 14, rx: 3.4, fill: t.ramp[k], cls: c.anim('pop', 0.4 + k * 0.05) })
    );
  }
  lx += 5 * 20 + 2;
  body.push(c.text(lx, ly + 12, 'More', { size: 14, fill: t.muted, delay: 0.6 }));

  // divider + right panel
  const divX = 990;
  body.push(c.rect({ x: divX, y: Y0, w: 2, h: 262, rx: 1, fill: t.border, cls: c.anim('growy', 0.2) }));
  const px = divX + 28;
  const pw = W - 40 - px;

  const longest = st.longest;
  const current = st.current;
  const blocks = [
    { label: 'Total contributions', value: fmtNum(st.total), sub: 'in the last 12 months', accent: false },
    {
      label: 'Current streak',
      value: `${current.length} ${current.length === 1 ? 'day' : 'days'}`,
      sub: current.length ? fmtRange(current.start, current.end) : 'no active streak',
      accent: current.length > 0,
    },
    {
      label: 'Longest streak',
      value: `${longest.length} ${longest.length === 1 ? 'day' : 'days'}`,
      sub: longest.length ? fmtRange(longest.start, longest.end) : 'no streak yet',
      accent: longest.length > 0,
    },
  ];
  blocks.forEach((b, i) => {
    const top = 96 + i * 92;
    const d = 1.85 + i * 0.14;
    const subSize = Math.min(13, pw / (b.sub.length * 0.6));
    body.push(
      c.text(px, top + 16, b.label, { size: 14, fill: t.muted, delay: d }),
      c.text(px, top + 54, b.value, { size: 30, weight: 700, fill: b.accent ? t.hot : t.ink, delay: d + 0.06 }),
      c.text(px, top + 78, b.sub, { size: Math.round(subSize * 10) / 10, fill: t.muted, delay: d + 0.12 })
    );
  });

  // longest streak: overlay squares that light up one day at a time
  const streakCells = [];
  if (longest.length > 0) {
    for (let col = 0; col < cols; col++) {
      for (let row = 0; row < 7; row++) {
        const date = weeks[col][row].date;
        if (date >= longest.start && date <= longest.end) streakCells.push({ col, row });
      }
    }
  }
  // one day after another: 60 ms per day for ordinary streaks, compressed to a
  // 2.6 s wave when the streak is very long (e.g. 150+ days) so the finished
  // card still rests, readable, for most of the loop.
  const lightStart = 1.55;
  const step = streakCells.length > 1 ? Math.min(0.06, 2.6 / (streakCells.length - 1)) : 0.06;
  streakCells.forEach((cell, i) => {
    const d = Math.round((lightStart + i * step) * 100) / 100;
    const x = X0 + cell.col * PITCH;
    const y = Y0 + cell.row * PITCH;
    body.push(
      c.rect({
        x: x - 2.5,
        y: y - 2.5,
        w: CELL + 5,
        h: CELL + 5,
        rx: 5.5,
        fill: t.hot,
        stroke: t.ink,
        sw: 2.2,
        cls: c.anim('pulse', d, { pop: 0.42 }),
      })
    );
  });

  c.body.push(c.frame(26), ...body);
  return c;
}
