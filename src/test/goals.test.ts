import { describe, expect, it } from "vitest";
import {
  clampWeeklyHours,
  dailyGoalFromWeekly,
  monthlyGoalFromWeekly,
  weekdaysInMonth,
  weeklyGoalFromMonthly,
} from "@/lib/goals";

describe("goal math", () => {
  it("derives daily goal as weekly / 5 and monthly goal as daily * weekdays in month", () => {
    // November 2026 has 21 weekdays (Sun Nov 1 -> Mon Nov 30)
    expect(weekdaysInMonth(2026, 10)).toBe(21);
    expect(dailyGoalFromWeekly(40)).toBe(8);
    expect(monthlyGoalFromWeekly(40, 2026, 10)).toBe(168);
  });

  it("varies monthly goal with the number of weekdays in the month", () => {
    // December 2026 has 23 weekdays (Tue Dec 1 -> Thu Dec 31)
    expect(weekdaysInMonth(2026, 11)).toBe(23);
    expect(monthlyGoalFromWeekly(40, 2026, 11)).toBe(184);
  });

  it("converts a monthly goal back to weekly hours", () => {
    expect(weeklyGoalFromMonthly(168, 2026, 10)).toBe(40);
    expect(weeklyGoalFromMonthly(147, 2026, 10)).toBe(35);
  });

  it("clamps weekly hours to 1..100 in half-hour steps", () => {
    expect(clampWeeklyHours(0)).toBe(1);
    expect(clampWeeklyHours(-10)).toBe(1);
    expect(clampWeeklyHours(150)).toBe(100);
    expect(clampWeeklyHours(37.4)).toBe(37.5);
    expect(clampWeeklyHours(Number.NaN)).toBe(40);
  });
});