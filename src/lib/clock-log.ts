import type { BreakKind } from "./break";
import { LOCATION } from "./panel-data";
import type { ClockAction, ClockState } from "./rize-session";
import { CHART_DAYS, shiftDate, workshopDate, workshopMidnightUtc, type RizeDay, type RizeMetrics } from "./rize-summary";

export type ClockEvent = {
  id?: string;
  kind: "in" | "break" | "out";
  breakKind: BreakKind | null;
  at: number;
  source: "panel" | "rize";
};

export type DailySeconds = {
  work: Map<string, number>;
  break: Map<string, number>;
};

export function parseClockAction(action: ClockAction): { kind: "in" | "break" | "out"; breakKind: BreakKind | null } {
  if (action === "in") return { kind: "in", breakKind: null };
  if (action === "out") return { kind: "out", breakKind: null };
  return { kind: "break", breakKind: action.slice(6) as BreakKind };
}

export function latestClockState(events: ClockEvent[]): ClockState {
  if (!events.length) return { status: "out", kind: null, startedAt: null };
  let last = events[0]!;
  for (const ev of events) {
    if (ev.at >= last.at) last = ev;
  }
  if (last.kind === "out") return { status: "out", kind: null, startedAt: null };
  return {
    status: last.kind,
    kind: last.kind === "break" ? (last.breakKind ?? "general") : null,
    startedAt: last.at,
  };
}

/**
 * Computes per-calendar-day worked and break seconds in the workshop timezone,
 * splitting spans that cross local midnight and including any currently running session.
 */
export function localWorkTotals(events: ClockEvent[], nowMs: number, tz = LOCATION.timeZone): DailySeconds {
  const work = new Map<string, number>();
  const brk = new Map<string, number>();
  if (!events.length) return { work, break: brk };

  const sorted = [...events].sort((a, b) => a.at - b.at);
  const dateOf = (ms: number) => {
    if (tz === LOCATION.timeZone) return workshopDate(new Date(ms));
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(ms));
    const v = (n: string) => parts.find((p) => p.type === n)?.value ?? "";
    return `${v("year")}-${v("month")}-${v("day")}`;
  };

  for (let i = 0; i < sorted.length; i++) {
    const ev = sorted[i]!;
    if (ev.kind === "out") continue;
    const nextEv = sorted[i + 1];
    const endMs = Math.min(nextEv ? nextEv.at : nowMs, nowMs);
    if (endMs <= ev.at) continue;

    const target = ev.kind === "in" ? work : brk;
    let cursor = ev.at;
    while (cursor < endMs) {
      const day = dateOf(cursor);
      const nextMidnight = Date.parse(workshopMidnightUtc(shiftDate(day, 1)));
      const sliceEnd = nextMidnight > cursor ? Math.min(endMs, nextMidnight) : endMs;
      const sec = Math.max(0, (sliceEnd - cursor) / 1000);
      if (sec > 0) target.set(day, (target.get(day) ?? 0) + sec);
      cursor = sliceEnd;
    }
  }

  return { work, break: brk };
}

/**
 * Merges Rize aggregate metrics with local clock totals so each day shows
 * whichever is larger (never less than Rize). Returns null metrics if neither source has data.
 */
export function mergeRizeWithLocal(
  rize: RizeMetrics | null,
  local: DailySeconds,
  today: string,
): { metrics: RizeMetrics | null; todayWorkSec: number; todayBreakSec: number } {
  const hasLocal = local.work.size > 0 || local.break.size > 0;
  if (!rize && !hasLocal) return { metrics: null, todayWorkSec: 0, todayBreakSec: 0 };

  const rizeByDate = new Map<string, number>();
  if (rize) {
    for (const d of rize.fortnight) {
      if (d.h != null) rizeByDate.set(d.date, d.h * 3600);
    }
    const ym = `${rize.month.year}-${String(rize.month.month + 1).padStart(2, "0")}`;
    rize.month.hours.forEach((h, i) => {
      if (h != null) rizeByDate.set(`${ym}-${String(i + 1).padStart(2, "0")}`, h * 3600);
    });
    rizeByDate.set(today, Math.max(rizeByDate.get(today) ?? 0, rize.today.hoursWorkedMin * 60));
  }

  const workSec = (date: string) => Math.max(rizeByDate.get(date) ?? 0, local.work.get(date) ?? 0);
  const todayWorkSec = workSec(today);
  const todayBreakSec = Math.max((rize?.today.breakMin ?? 0) * 60, local.break.get(today) ?? 0);

  const d = new Date(`${today}T12:00:00Z`);
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth();
  const sinceMonday = (d.getUTCDay() + 6) % 7;

  const fortnight: RizeDay[] = Array.from({ length: CHART_DAYS }, (_, i) => {
    const date = shiftDate(today, i - (CHART_DAYS - 1));
    const day = i === CHART_DAYS - 1
      ? "Today"
      : new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));
    return { day, h: workSec(date) / 3600, date };
  });
  const week = fortnight.slice(-7).map(({ day, h }) => ({ day, h }));
  const monthHours = Array.from({ length: new Date(Date.UTC(year, month + 1, 0)).getUTCDate() }, (_, i) => {
    const date = `${today.slice(0, 7)}-${String(i + 1).padStart(2, "0")}`;
    return date > today ? null : workSec(date) / 3600;
  });

  return {
    todayWorkSec,
    todayBreakSec,
    metrics: {
      today: {
        hoursWorkedMin: Math.floor(todayWorkSec / 60),
        focusMin: rize?.today.focusMin ?? 0,
        breakMin: Math.floor(todayBreakSec / 60),
        meetingMin: rize?.today.meetingMin ?? 0,
      },
      week,
      fortnight,
      month: {
        label: new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(d),
        year,
        month,
        hours: monthHours,
      },
      weekHours: week.slice(6 - sinceMonday).reduce((sum, b) => sum + (b.h ?? 0), 0),
      monthHours: monthHours.reduce<number>((sum, h) => sum + (h ?? 0), 0),
    },
  };
}

export type QuickTimeTarget =
  | { mode: "edit"; kind: "in" | "out"; event: ClockEvent & { id: string }; initialMs: number }
  | { mode: "add"; kind: "in" | "out"; event: null; initialMs: number };

function calendarDate(ms: number, tz: string): string {
  if (tz === LOCATION.timeZone) return workshopDate(new Date(ms));
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(ms));
  const v = (n: string) => parts.find((p) => p.type === n)?.value ?? "";
  return `${v("year")}-${v("month")}-${v("day")}`;
}

export function resolveQuickTimeTarget(
  events: ClockEvent[],
  kind: "in" | "out",
  nowMs: number,
  tz = LOCATION.timeZone,
): QuickTimeTarget {
  const today = calendarDate(nowMs, tz);
  const latestToday = [...events]
    .filter((e): e is ClockEvent & { id: string } => Boolean(e.id) && e.kind === kind && calendarDate(e.at, tz) === today)
    .sort((a, b) => b.at - a.at)[0];

  if (kind === "out") {
    const state = latestClockState(events);
    if (state.status !== "out") {
      return { mode: "add", kind: "out", event: null, initialMs: nowMs };
    }
    if (latestToday) {
      return { mode: "edit", kind: "out", event: latestToday, initialMs: latestToday.at };
    }
    return { mode: "add", kind: "out", event: null, initialMs: nowMs };
  }

  if (latestToday) {
    return { mode: "edit", kind: "in", event: latestToday, initialMs: latestToday.at };
  }
  return { mode: "add", kind: "in", event: null, initialMs: nowMs };
}

export function validateQuickTimeEdit(
  events: ClockEvent[],
  target: QuickTimeTarget,
  candidateMs: number,
  nowMs: number,
): string | null {
  if (candidateMs > nowMs) return "Time cannot be in the future";

  const sorted = [...events].sort((a, b) => a.at - b.at);
  if (target.kind === "out") {
    const priorIn = target.mode === "edit"
      ? [...sorted].reverse().find((e) => e.kind === "in" && e.id !== target.event.id && e.at < target.event.at)
      : [...sorted].reverse().find((e) => e.kind === "in");
    if (priorIn && candidateMs <= priorIn.at) {
      return "Clock out must be after clock in";
    }
  } else if (target.mode === "edit") {
    const nextOut = sorted.find((e) => e.kind === "out" && e.id !== target.event.id && e.at > target.event.at);
    if (nextOut && candidateMs >= nextOut.at) {
      return "Clock in must be before clock out";
    }
  }

  return null;
}

/**
 * Builds dashboard metrics purely from the app's internal clock log,
 * completely independent of Rize. Always returns valid metrics (0 when empty).
 */
export function localClockMetrics(
  local: DailySeconds,
  today: string,
): { metrics: RizeMetrics; todayWorkSec: number; todayBreakSec: number } {
  const workSec = (date: string) => local.work.get(date) ?? 0;
  const todayWorkSec = workSec(today);
  const todayBreakSec = local.break.get(today) ?? 0;

  const d = new Date(`${today}T12:00:00Z`);
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth();
  const sinceMonday = (d.getUTCDay() + 6) % 7;

  const fortnight: RizeDay[] = Array.from({ length: CHART_DAYS }, (_, i) => {
    const date = shiftDate(today, i - (CHART_DAYS - 1));
    const day = i === CHART_DAYS - 1
      ? "Today"
      : new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));
    return { day, h: workSec(date) / 3600, date };
  });
  const week = fortnight.slice(-7).map(({ day, h }) => ({ day, h }));
  const monthHours = Array.from({ length: new Date(Date.UTC(year, month + 1, 0)).getUTCDate() }, (_, i) => {
    const date = `${today.slice(0, 7)}-${String(i + 1).padStart(2, "0")}`;
    return date > today ? null : workSec(date) / 3600;
  });

  return {
    todayWorkSec,
    todayBreakSec,
    metrics: {
      today: {
        hoursWorkedMin: Math.floor(todayWorkSec / 60),
        focusMin: 0,
        breakMin: Math.floor(todayBreakSec / 60),
        meetingMin: 0,
      },
      week,
      fortnight,
      month: {
        label: new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(d),
        year,
        month,
        hours: monthHours,
      },
      weekHours: week.slice(6 - sinceMonday).reduce((sum, b) => sum + (b.h ?? 0), 0),
      monthHours: monthHours.reduce<number>((sum, h) => sum + (h ?? 0), 0),
    },
  };
}