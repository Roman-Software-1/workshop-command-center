import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const clockAction = z.enum(["in", "out", "break:bathroom", "break:coffee", "break:general"]);
const eventKind = z.enum(["in", "break", "out"]);
const breakKindSchema = z.enum(["bathroom", "coffee", "general"]).nullable();
const isoDate = z.string().refine((s) => Number.isFinite(Date.parse(s)), "Invalid timestamp");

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

export const addClockEvent = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ action: clockAction, at: isoDate }).parse(d))
  .handler(async ({ data }) => {
    const { recordClockEvent } = await import("./clock-log.server");
    return recordClockEvent(data.action, "panel", data.at);
  });

export const updateClockEvent = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({ id: z.string().uuid(), kind: eventKind, breakKind: breakKindSchema, at: isoDate }).parse(d),
  )
  .handler(async ({ data }) => {
    const { updateClockEventRow } = await import("./clock-log.server");
    return updateClockEventRow({ id: data.id, kind: data.kind, breakKind: data.breakKind, atIso: data.at });
  });

export const deleteClockEvent = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { deleteClockEventRow } = await import("./clock-log.server");
    return deleteClockEventRow(data.id);
  });