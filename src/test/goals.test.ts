import { describe, expect, it } from "vitest";
import {
  clampWeeklyHours,
  dailyGoalFromWeekly,
  monthlyGoalFromWeekly,
  normalizeWorkDays,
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

  it("uses custom selected work days for daily and monthly goal math", () => {
    // 4-day week (Mon-Thu): 40h / 4 = 10h/day; Nov 2026 has 17 Mon-Thu days -> 170h
    const fourDays = [1, 2, 3, 4];
    expect(dailyGoalFromWeekly(40, fourDays)).toBe(10);
    expect(weekdaysInMonth(2026, 10, fourDays)).toBe(17);
    expect(monthlyGoalFromWeekly(40, 2026, 10, fourDays)).toBe(170);
    expect(weeklyGoalFromMonthly(170, 2026, 10, fourDays)).toBe(40);

    // 6-day week (Mon-Sat): 48h / 6 = 8h/day; Nov 2026 has 25 Mon-Sat days -> 200h
    const sixDays = [1, 2, 3, 4, 5, 6];
    expect(dailyGoalFromWeekly(48, sixDays)).toBe(8);
    expect(weekdaysInMonth(2026, 10, sixDays)).toBe(25);
    expect(monthlyGoalFromWeekly(48, 2026, 10, sixDays)).toBe(200);
  });

  it("normalizes work days and falls back to Mon-Fri when empty", () => {
    expect(normalizeWorkDays([])).toEqual([1, 2, 3, 4, 5]);
    expect(normalizeWorkDays([5, 1, 5, 9, -1])).toEqual([1, 5]);
  });
});