import { describe, expect, it } from "vitest";
import { CLICKUP_TEAM_ID, CLICKUP_WORKSHOP_TASK_ID, clickupTimerRequest } from "@/lib/clickup-timer.server";

describe("ClickUp timer sync", () => {
  it("clock in starts the timer on Workshop/ General (1dfq9k6571j)", () => {
    expect(clickupTimerRequest("in")).toEqual({
      path: `/api/v2/team/${CLICKUP_TEAM_ID}/time_entries/start`,
      body: { tid: CLICKUP_WORKSHOP_TASK_ID },
    });
  });

  it("clock out stops the running ClickUp timer", () => {
    expect(clickupTimerRequest("out")).toEqual({
      path: `/api/v2/team/${CLICKUP_TEAM_ID}/time_entries/stop`,
    });
  });

  it("taking a break stops the running ClickUp timer", () => {
    expect(clickupTimerRequest("break:coffee")).toEqual({
      path: `/api/v2/team/${CLICKUP_TEAM_ID}/time_entries/stop`,
    });
  });
});