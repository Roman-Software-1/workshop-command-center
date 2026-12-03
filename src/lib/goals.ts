export const MIN_WEEKLY_HOURS = 1;
export const MAX_WEEKLY_HOURS = 100;
export const DEFAULT_WEEKLY_HOURS = 40;
export const GOAL_STEP = 0.5;
export const DEFAULT_WORK_DAYS = [1, 2, 3, 4, 5] as const;
export const CHART_MODE_KEY = "workshop:chart-mode";
export const CHART_RANGE_KEY = "workshop:chart-range";

export type ChartMode = "line" | "bar";
export type ChartRange = 7 | 14;
export type PanelGoals = {
  weeklyHours: number;
  workDays: number[];
  chartMode: ChartMode;
  chartRange: ChartRange;
};

export const WORK_DAY_OPTIONS = [
  { day: 1, short: "M", name: "Monday" },
  { day: 2, short: "T", name: "Tuesday" },
  { day: 3, short: "W", name: "Wednesday" },
  { day: 4, short: "T", name: "Thursday" },
  { day: 5, short: "F", name: "Friday" },
  { day: 6, short: "S", name: "Saturday" },
  { day: 0, short: "S", name: "Sunday" },
] as const;

const roundHalf = (n: number) => Math.round(n * 2) / 2;

export function normalizeWorkDays(days: readonly number[] | null | undefined): number[] {
  if (!days || !days.length) return [...DEFAULT_WORK_DAYS];
  const unique = Array.from(new Set(days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))).sort((a, b) => a - b);
  return unique.length > 0 ? unique : [...DEFAULT_WORK_DAYS];
}

export function clampWeeklyHours(hours: number): number {
  if (!Number.isFinite(hours)) return DEFAULT_WEEKLY_HOURS;
  return Math.min(MAX_WEEKLY_HOURS, Math.max(MIN_WEEKLY_HOURS, roundHalf(hours)));
}

/** Count selected work days in a 0-indexed month (0 = Jan, 11 = Dec). */
export function weekdaysInMonth(year: number, month: number, workDays: readonly number[] = DEFAULT_WORK_DAYS): number {
  const active = new Set(normalizeWorkDays(workDays));
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  let count = 0;
  for (let d = 1; d <= days; d++) {
    const dow = new Date(Date.UTC(year, month, d)).getUTCDay();
    if (active.has(dow)) count++;
  }
  return count;
}

export function dailyGoalFromWeekly(weeklyHours: number, workDays: readonly number[] = DEFAULT_WORK_DAYS): number {
  const count = normalizeWorkDays(workDays).length;
  return Math.round((weeklyHours / count) * 100) / 100;
}

export function monthlyGoalFromWeekly(
  weeklyHours: number,
  year: number,
  month: number,
  workDays: readonly number[] = DEFAULT_WORK_DAYS,
): number {
  const count = normalizeWorkDays(workDays).length;
  const wd = weekdaysInMonth(year, month, workDays);
  return Math.round(((weeklyHours / count) * wd) * 10) / 10;
}

export function weeklyGoalFromMonthly(
  monthlyHours: number,
  year: number,
  month: number,
  workDays: readonly number[] = DEFAULT_WORK_DAYS,
): number {
  const count = normalizeWorkDays(workDays).length;
  const wd = weekdaysInMonth(year, month, workDays);
  if (wd <= 0) return DEFAULT_WEEKLY_HOURS;
  return clampWeeklyHours((monthlyHours / wd) * count);
}

export function formatGoalHours(hours: number): string {
  const rounded = Math.round(hours * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}h` : `${rounded.toFixed(1)}h`;
}