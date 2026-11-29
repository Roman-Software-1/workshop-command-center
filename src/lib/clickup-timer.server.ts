import type { ClockAction } from "./rize-session";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/clickup";
export const CLICKUP_TEAM_ID = "9017949585";
export const CLICKUP_WORKSHOP_TASK_ID = "1dfq9k6571j";

export function clickupTimerRequest(action: ClockAction): { path: string; body?: Record<string, string> } {
  if (action === "in") {
    return { path: `/api/v2/team/${CLICKUP_TEAM_ID}/time_entries/start`, body: { tid: CLICKUP_WORKSHOP_TASK_ID } };
  }
  return { path: `/api/v2/team/${CLICKUP_TEAM_ID}/time_entries/stop` };
}

export async function syncClickUpTimer(action: ClockAction): Promise<void> {
  const apiKey = process.env["LOVABLE_API_KEY"];
  const connectionKey = process.env["CLICKUP_CONNECTION_KEY"];
  if (!apiKey || !connectionKey) return;

  const req = clickupTimerRequest(action);
  const res = await fetch(`${GATEWAY_URL}${req.path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "X-Connection-Api-Key": connectionKey,
      "Content-Type": "application/json",
    },
    ...(req.body ? { body: JSON.stringify(req.body) } : {}),
    signal: AbortSignal.timeout(15_000),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    // Stopping when no timer is running is a no-op, not a failure.
    if (action !== "in" && (res.status === 400 || res.status === 404)) return;
    console.error(`ClickUp timer request failed [${res.status}]: ${text}`);
    throw new Error(`ClickUp timer unavailable (${res.status})`);
  }
}