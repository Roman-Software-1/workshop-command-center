export const MIN_WEEKLY_HOURS = 1;
export const MAX_WEEKLY_HOURS = 100;
export const DEFAULT_WEEKLY_HOURS = 40;
export const GOAL_STEP = 0.5;
export const CHART_MODE_KEY = "workshop:chart-mode";
export const CHART_RANGE_KEY = "workshop:chart-range";

export type ChartMode = "line" | "bar";
export type ChartRange = 7 | 14;

const roundHalf = (n: number) => Math.round(n * 2) / 2;

export function clampWeeklyHours(hours: number): number {
  if (!Number.isFinite(hours)) return DEFAULT_WEEKLY_HOURS;
  return Math.min(MAX_WEEKLY_HOURS, Math.max(MIN_WEEKLY_HOURS, roundHalf(hours)));
}

/** Count Mon–Fri days in a 0-indexed month (0 = Jan, 11 = Dec). */
export function weekdaysInMonth(year: number, month: number): number {
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  let count = 0;
  for (let d = 1; d <= days; d++) {
    const dow = new Date(Date.UTC(year, month, d)).getUTCDay();
    if (dow >= 1 && dow <= 5) count++;
  }
  return count;
}

export function dailyGoalFromWeekly(weeklyHours: number): number {
  return Math.round((weeklyHours / 5) * 100) / 100;
}

export function monthlyGoalFromWeekly(weeklyHours: number, year: number, month: number): number {
  const wd = weekdaysInMonth(year, month);
  return Math.round(((weeklyHours / 5) * wd) * 10) / 10;
}

export function weeklyGoalFromMonthly(monthlyHours: number, year: number, month: number): number {
  const wd = weekdaysInMonth(year, month);
  if (wd <= 0) return DEFAULT_WEEKLY_HOURS;
  return clampWeeklyHours((monthlyHours / wd) * 5);
}

export function formatGoalHours(hours: number): string {
  const rounded = Math.round(hours * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}h` : `${rounded.toFixed(1)}h`;
}