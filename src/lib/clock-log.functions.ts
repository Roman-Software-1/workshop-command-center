import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const clockAction = z.enum(["in", "out", "break:bathroom", "break:coffee", "break:general"]);

export const getClockEvents = createServerFn({ method: "GET" }).handler(async () => {
  const { readClockEvents } = await import("./clock-log.server");
  return readClockEvents();
});

export const logClockEvent = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => clockAction.parse(d))
  .handler(async ({ data }) => {
    const { recordClockEvent } = await import("./clock-log.server");
    return recordClockEvent(data, "panel");
  });