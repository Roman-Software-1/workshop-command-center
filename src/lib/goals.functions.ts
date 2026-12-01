import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import { DEFAULT_WEEKLY_HOURS, MAX_WEEKLY_HOURS, MIN_WEEKLY_HOURS } from "./goals";

const weeklyHoursSchema = z.object({
  weeklyHours: z.number().finite().min(MIN_WEEKLY_HOURS).max(MAX_WEEKLY_HOURS),
});

export const getPanelGoals = createServerFn({ method: "GET" }).handler(async () => {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) return { weeklyHours: DEFAULT_WEEKLY_HOURS };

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
    .select("weekly_hours")
    .eq("id", 1)
    .maybeSingle();

  if (error || !data) return { weeklyHours: DEFAULT_WEEKLY_HOURS };
  return { weeklyHours: Number(data.weekly_hours) };
});

export const setPanelGoals = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => weeklyHoursSchema.parse(input))
  .handler(async ({ data }) => {
    const rounded = Math.round(data.weeklyHours * 2) / 2;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("panel_goals")
      .upsert({ id: 1, weekly_hours: rounded, updated_at: new Date().toISOString() }, { onConflict: "id" })
      .select("weekly_hours")
      .single();

    if (error || !row) throw new Error("Could not save goal");
    return { weeklyHours: Number(row.weekly_hours) };
  });