import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import {
  DEFAULT_WEEKLY_HOURS,
  DEFAULT_WORK_DAYS,
  MAX_WEEKLY_HOURS,
  MIN_WEEKLY_HOURS,
  normalizeWorkDays,
  type ChartMode,
  type ChartRange,
  type PanelGoals,
} from "./goals";

const DEFAULT_GOALS: PanelGoals = {
  weeklyHours: DEFAULT_WEEKLY_HOURS,
  workDays: [...DEFAULT_WORK_DAYS],
  chartMode: "line",
  chartRange: 7,
};

const panelGoalsPatchSchema = z.object({
  weeklyHours: z.number().finite().min(MIN_WEEKLY_HOURS).max(MAX_WEEKLY_HOURS).optional(),
  workDays: z.array(z.number().int().min(0).max(6)).min(1).max(7).optional(),
  chartMode: z.enum(["line", "bar"]).optional(),
  chartRange: z.union([z.literal(7), z.literal(14)]).optional(),
});

function toPanelGoals(row: {
  weekly_hours: number;
  work_days?: number[] | null;
  chart_mode?: string | null;
  chart_range?: number | null;
}): PanelGoals {
  return {
    weeklyHours: Number(row.weekly_hours),
    workDays: normalizeWorkDays(row.work_days),
    chartMode: row.chart_mode === "bar" ? "bar" : "line",
    chartRange: row.chart_range === 14 ? 14 : 7,
  };
}

export const getPanelGoals = createServerFn({ method: "GET" }).handler(async (): Promise<PanelGoals> => {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) return DEFAULT_GOALS;

  const supabasePublic = createClient<Database>(url, key, {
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

  const { data, error } = await supabasePublic
    .from("panel_goals")
    .select("weekly_hours, work_days, chart_mode, chart_range")
    .eq("id", 1)
    .maybeSingle();

  if (error || !data) return DEFAULT_GOALS;
  return toPanelGoals(data);
});

export const setPanelGoals = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => panelGoalsPatchSchema.parse(input))
  .handler(async ({ data }): Promise<PanelGoals> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const patch: {
      id: number;
      updated_at: string;
      weekly_hours?: number;
      work_days?: number[];
      chart_mode?: ChartMode;
      chart_range?: ChartRange;
    } = { id: 1, updated_at: new Date().toISOString() };
    if (data.weeklyHours !== undefined) patch.weekly_hours = Math.round(data.weeklyHours * 2) / 2;
    if (data.workDays !== undefined) patch.work_days = normalizeWorkDays(data.workDays);
    if (data.chartMode !== undefined) patch.chart_mode = data.chartMode;
    if (data.chartRange !== undefined) patch.chart_range = data.chartRange;

    const { data: row, error } = await supabaseAdmin
      .from("panel_goals")
      .upsert(patch, { onConflict: "id" })
      .select("weekly_hours, work_days, chart_mode, chart_range")
      .single();

    if (error || !row) throw new Error("Could not save goal");
    return toPanelGoals(row);
  });