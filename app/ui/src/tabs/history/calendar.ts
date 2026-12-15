// The availability calendar's cells (DESIGN §12.1: day × hour; G6). An hour's availability is
// the share of probes that were answered. Hours without measurements are "no data", never down
// (DESIGN §5.3).
import type { HourView } from './types';

export interface CalendarCell {
  /** Row: the day's index in `days`. */
  day: number;
  /** Column: the local hour, 0–23. */
  hour: number;
  /** Start of the hour (Unix ms). */
  t: number;
  measured: number;
  failed: number;
  /** Answered probes, % (0–100). */
  percent: number;
}

export interface Calendar {
  /** Local midnights, oldest first. */
  days: number[];
  cells: CalendarCell[];
}

/** Local midnight of the day of `ms`. */
export function localDay(ms: number): number {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** The next local midnight after `day` (a day may be 23 or 25 hours long). */
function nextDay(day: number): number {
  const d = new Date(day);
  d.setDate(d.getDate() + 1);
  return d.getTime();
}

/** The local days of `[from, to)` and the hours with measurements on them. */
export function calendarCells(hours: readonly HourView[], from: number, to: number): Calendar {
  const days: number[] = [];
  for (let day = localDay(from); day < to; day = nextDay(day)) days.push(day);
  const index = new Map(days.map((d, i) => [d, i]));
  const byCell = new Map<string, CalendarCell>();
  for (const h of hours) {
    if (h.measured <= 0) continue;
    const day = index.get(localDay(h.t));
    if (day === undefined) continue;
    const hour = new Date(h.t).getHours();
    const key = `${day}:${hour}`;
    const cell = byCell.get(key) ?? { day, hour, t: h.t, measured: 0, failed: 0, percent: 100 };
    cell.measured += h.measured;
    cell.failed += h.failed;
    cell.percent = (100 * (cell.measured - cell.failed)) / cell.measured;
    byCell.set(key, cell);
  }
  return { days, cells: [...byCell.values()] };
}

export interface Summary {
  /** Answered probes over the range, %; `null` without measurements. */
  percent: number | null;
  /** Hours with measurements. */
  hours: number;
  /** The day with the lowest availability. */
  worst: { day: number; percent: number } | null;
}

/** G6: "% of time without problems" over the range, and its worst day. */
export function summary(calendar: Calendar): Summary {
  let measured = 0;
  let failed = 0;
  const perDay = new Map<number, { measured: number; failed: number }>();
  for (const c of calendar.cells) {
    measured += c.measured;
    failed += c.failed;
    const d = perDay.get(c.day) ?? { measured: 0, failed: 0 };
    d.measured += c.measured;
    d.failed += c.failed;
    perDay.set(c.day, d);
  }
  let worst: Summary['worst'] = null;
  for (const [day, d] of perDay) {
    const percent = (100 * (d.measured - d.failed)) / d.measured;
    if (!worst || percent < worst.percent) worst = { day: calendar.days[day]!, percent };
  }
  return {
    percent: measured > 0 ? (100 * (measured - failed)) / measured : null,
    hours: calendar.cells.length,
    worst,
  };
}

/** Colour bands of the calendar, worst first: a cell takes the first whose `min` it reaches. */
export const BANDS = [
  { min: 0, color: '#e03131' },
  { min: 80, color: '#f76707' },
  { min: 95, color: '#fab005' },
  { min: 99, color: '#94d82d' },
  { min: 99.9, color: '#2f9e44' },
] as const;

/** "99.95" → 99.9 (never rounded up to 100 while something failed). */
export function percentText(percent: number): number {
  return Math.floor(percent * 10) / 10;
}
