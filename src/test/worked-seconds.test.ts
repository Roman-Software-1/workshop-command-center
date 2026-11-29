import { describe, expect, it } from "vitest";
import { fmtHMS, liveWorkedSeconds } from "@/lib/panel-data";

describe("hours worked seconds", () => {
  it("formats hours, minutes, and padded seconds", () => {
    expect(fmtHMS(4 * 3600 + 20 * 60 + 7)).toEqual({ h: 4, m: "20", s: "07" });
    expect(fmtHMS(-10)).toEqual({ h: 0, m: "00", s: "00" });
  });

  it("ticks up only while clocked in", () => {
    const updated = 1_700_000_000_000;
    expect(liveWorkedSeconds(260, "in", updated, updated + 37_000)).toBe(260 * 60 + 37);
    expect(liveWorkedSeconds(260, "break", updated, updated + 37_000)).toBe(260 * 60);
    expect(liveWorkedSeconds(260, "out", updated, updated + 37_000)).toBe(260 * 60);
  });

  it("resets to the latest Rize total on refresh", () => {
    const refreshed = 1_700_000_060_000;
    expect(liveWorkedSeconds(261, "in", refreshed, refreshed + 2_000)).toBe(261 * 60 + 2);
  });
});