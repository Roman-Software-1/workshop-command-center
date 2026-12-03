import { describe, expect, it } from "vitest";
import { latestClockState, localClockMetrics, localWorkTotals, mergeRizeWithLocal, type ClockEvent } from "@/lib/clock-log";
import { publicRizeMetrics } from "@/lib/rize-summary";
import { rizeTotalsQuery } from "@/lib/rize.queries";

describe("clock-log", () => {
  it("sums completed and running work and break spans on a single Detroit day", () => {
    // 2026-12-03 is EST (UTC-5): 09:00 local = 14:00Z
    const events: ClockEvent[] = [
      { kind: "in", breakKind: null, at: Date.parse("2026-12-03T14:00:00Z"), source: "panel" },
      { kind: "break", breakKind: "coffee", at: Date.parse("2026-12-03T15:30:00Z"), source: "panel" },
      { kind: "in", breakKind: null, at: Date.parse("2026-12-03T15:45:00Z"), source: "panel" },
    ];
    const nowMs = Date.parse("2026-12-03T16:15:00Z"); // 30m into second work block
    const totals = localWorkTotals(events, nowMs);

    expect(totals.work.get("2026-12-03")).toBe(7200); // 90m + 30m = 2h
    expect(totals.break.get("2026-12-03")).toBe(900); // 15m
    expect(latestClockState(events)).toEqual({
      status: "in",
      kind: null,
      startedAt: Date.parse("2026-12-03T15:45:00Z"),
    });
  });

  it("splits a session that crosses Detroit midnight across both calendar days", () => {
    // 2026-12-03 23:30 EST = 2026-12-04T04:30:00Z; midnight EST = 2026-12-04T05:00:00Z
    const events: ClockEvent[] = [
      { kind: "in", breakKind: null, at: Date.parse("2026-12-04T04:30:00Z"), source: "panel" },
      { kind: "out", breakKind: null, at: Date.parse("2026-12-04T05:45:00Z"), source: "panel" },
    ];
    const totals = localWorkTotals(events, Date.parse("2026-12-04T06:00:00Z"));

    expect(totals.work.get("2026-12-03")).toBe(1800); // 30m before midnight
    expect(totals.work.get("2026-12-04")).toBe(2700); // 45m after midnight
  });

  it("never shows less than Rize on any day, and keeps larger local totals", () => {
    const today = "2026-12-03";
    const rize = publicRizeMetrics(
      [{ date: today, workHours: 3600, focusTime: 1800, breakTime: 1200, meetingTime: 600 }],
      today,
      new Map([
        ["2026-12-02", 14400], // Rize has 4h yesterday
        [today, 3600],         // Rize has 1h today
      ]),
    );
    const local = {
      work: new Map([
        ["2026-12-02", 7200], // local has 2h yesterday -> Rize 4h wins
        [today, 9000],        // local has 2.5h today -> local wins
      ]),
      break: new Map([[today, 600]]), // local 10m < Rize 20m -> Rize 20m wins
    };
    const merged = mergeRizeWithLocal(rize, local, today);

    expect(merged.todayWorkSec).toBe(9000);
    expect(merged.todayBreakSec).toBe(1200);
    expect(merged.metrics?.today.hoursWorkedMin).toBe(150);
    expect(merged.metrics?.today.breakMin).toBe(20);
    const yesterday = merged.metrics?.fortnight.find((d) => d.date === "2026-12-02");
    expect(yesterday?.h).toBe(4);
  });

  it("returns null metrics when both Rize and local log are empty (never fabricates)", () => {
    const merged = mergeRizeWithLocal(null, { work: new Map(), break: new Map() }, "2026-12-03");
    expect(merged.metrics).toBeNull();
    expect(merged.todayWorkSec).toBe(0);
  });

  it("polls Rize totals every 5 minutes", () => {
    expect(rizeTotalsQuery.refetchInterval).toBe(300_000);
    expect(rizeTotalsQuery.staleTime).toBe(300_000);
  });

  it("computes pure internal metrics without Rize influence, returning 0h when empty", () => {
    const today = "2026-12-03";
    const empty = localClockMetrics({ work: new Map(), break: new Map() }, today);
    expect(empty.todayWorkSec).toBe(0);
    expect(empty.todayBreakSec).toBe(0);
    expect(empty.metrics.today.hoursWorkedMin).toBe(0);

    const withEvents = localClockMetrics(
      { work: new Map([[today, 5400]]), break: new Map([[today, 300]]) },
      today,
    );
    expect(withEvents.todayWorkSec).toBe(5400);
    expect(withEvents.todayBreakSec).toBe(300);
    expect(withEvents.metrics.today.hoursWorkedMin).toBe(90);
    expect(withEvents.metrics.today.breakMin).toBe(5);
  });
});