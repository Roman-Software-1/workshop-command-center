import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { BreakKind } from "./break";
import { parseClockAction, type ClockEvent } from "./clock-log";
import type { ClockAction, ClockState } from "./rize-session";
import { rizeDateRange, shiftDate, workshopMidnightUtc } from "./rize-summary";

function publicClient() {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) return null;
  return createClient<Database>(url, key, {
    auth: { persistSession: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

function toEvent(row: { id: string; kind: string; break_kind: string | null; at: string; source: string }): ClockEvent {
  return {
    id: row.id,
    kind: row.kind as ClockEvent["kind"],
    breakKind: (row.break_kind as BreakKind | null) ?? null,
    at: Date.parse(row.at),
    source: row.source === "rize" ? "rize" : "panel",
  };
}

export async function readClockEvents(now = new Date()): Promise<ClockEvent[]> {
  const sb = publicClient();
  if (!sb) return [];
  const range = rizeDateRange(now);
  const since = workshopMidnightUtc(shiftDate(range.start, -1));
  const { data, error } = await sb
    .from("clock_events")
    .select("id, kind, break_kind, at, source")
    .gte("at", since)
    .order("at", { ascending: true });
  if (error || !data) return [];
  return data.map(toEvent);
}

export async function recordClockEvent(action: ClockAction, source: "panel" | "rize", atIso?: string): Promise<ClockEvent> {
  const { kind, breakKind } = parseClockAction(action);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("clock_events")
    .insert({ kind, break_kind: breakKind, source, at: atIso ?? new Date().toISOString() })
    .select("id, kind, break_kind, at, source")
    .single();
  if (error || !data) throw new Error("Could not record clock event");
  return toEvent(data);
}

export async function updateClockEventRow(input: {
  id: string;
  kind: ClockEvent["kind"];
  breakKind: BreakKind | null;
  atIso: string;
}): Promise<ClockEvent> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("clock_events")
    .update({
      kind: input.kind,
      break_kind: input.kind === "break" ? (input.breakKind ?? "general") : null,
      at: input.atIso,
    })
    .eq("id", input.id)
    .select("id, kind, break_kind, at, source")
    .single();
  if (error || !data) throw new Error("Could not update clock event");
  return toEvent(data);
}

export async function deleteClockEventRow(id: string): Promise<{ id: string }> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.from("clock_events").delete().eq("id", id);
  if (error) throw new Error("Could not delete clock event");
  return { id };
}

const PANEL_GRACE_MS = 20_000;

/** Records an external Rize session change in clock_events so the local log stays complete. */
export async function recordRizeMirrorIfChanged(remote: ClockState): Promise<ClockEvent | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: latest } = await supabaseAdmin
    .from("clock_events")
    .select("id, kind, break_kind, at, source")
    .order("at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (latest) {
    const sameKind = latest.kind === remote.status && (remote.status !== "break" || latest.break_kind === remote.kind);
    if (sameKind) return null;
    // Don't let a stale Rize poll overwrite a tap just made on the workshop screen.
    if (latest.source === "panel" && Date.now() - Date.parse(latest.at) < PANEL_GRACE_MS) return null;
  } else if (remote.status === "out") {
    return null;
  }

  const action: ClockAction = remote.status === "break" ? `break:${remote.kind ?? "general"}` : remote.status;
  const latestMs = latest ? Date.parse(latest.at) : 0;
  const atMs = remote.startedAt && remote.startedAt > latestMs ? remote.startedAt : Date.now();
  return recordClockEvent(action, "rize", new Date(atMs).toISOString());
}