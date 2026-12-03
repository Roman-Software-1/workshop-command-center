import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SAMPLE_TASKS, type WorkStatus } from "@/lib/panel-data";
import { BREAK_STORAGE_KEY, type BreakKind } from "@/lib/break";
import { clockStateQuery } from "@/lib/rize.queries";
import { setClockState } from "@/lib/rize.functions";
import { clockEventsQuery } from "@/lib/clock-log.queries";
import { logClockEvent } from "@/lib/clock-log.functions";
import { latestClockState, parseClockAction, type ClockEvent } from "@/lib/clock-log";
import type { ClockAction, ClockState } from "@/lib/rize-session";

/** `sync` (design A) records taps in the app's own clock log first, then syncs Rize/ClickUp in the background. */
export function usePanel({ sync = false }: { sync?: boolean } = {}) {
  const [status, setStatus] = useState<WorkStatus>("out");
  const [lights, setLights] = useState(true);
  const [preset, setPreset] = useState<string>("work");
  const [tasks, setTasks] = useState(SAMPLE_TASKS);
  const [now, setNow] = useState<Date | null>(null);
  const [shiftSec, setShiftSec] = useState(0);
  const [shiftStart, setShiftStart] = useState<number | null>(null);
  const [breakInfo, setBreakInfo] = useState<{ kind: BreakKind; startedAt: number } | null>(null);
  const [picking, setPicking] = useState(false);
  const [rizeUnsynced, setRizeUnsynced] = useState(false);
  const qc = useQueryClient();
  const remote = useQuery({ ...clockStateQuery, enabled: sync });
  const eventsQuery = useQuery({ ...clockEventsQuery, enabled: sync });
  const sending = useRef(0);
  const pendingAction = useRef<ClockAction | null>(null);
  const hydratedFromLog = useRef(false);

  const applyLocal = (s: ClockState) => {
    setStatus(s.status);
    setShiftStart(s.status === "in" ? s.startedAt : null);
    setBreakInfo(s.status === "break" && s.kind ? { kind: s.kind, startedAt: s.startedAt ?? Date.now() } : null);
  };
  const rizeMutation = useMutation({
    mutationFn: (action: ClockAction) => setClockState({ data: action }),
    onMutate: () => { sending.current++; },
    onSuccess: (s) => {
      pendingAction.current = null;
      setRizeUnsynced(false);
      qc.setQueryData(clockStateQuery.queryKey, s);
    },
    onError: (_err, action) => {
      pendingAction.current = action;
      setRizeUnsynced(true);
    },
    onSettled: () => { sending.current--; },
  });

  // Quietly retry background Rize sync if a tap failed to reach Rize.
  useEffect(() => {
    if (!sync || !rizeUnsynced) return;
    const id = setInterval(() => {
      if (pendingAction.current && sending.current === 0) {
        rizeMutation.mutate(pendingAction.current);
      }
    }, 15_000);
    return () => clearInterval(id);
  }, [sync, rizeUnsynced, rizeMutation]);

  // Hydrate initial status from the app's own clock log.
  useEffect(() => {
    if (!sync || !eventsQuery.data || hydratedFromLog.current) return;
    hydratedFromLog.current = true;
    if (eventsQuery.data.length > 0) applyLocal(latestClockState(eventsQuery.data));
  }, [sync, eventsQuery.data]);

  // Mirror external Rize changes unless a tap is in flight or waiting to sync.
  useEffect(() => {
    if (!sync || !remote.data || sending.current > 0 || rizeUnsynced) return;
    const r = remote.data;
    const differs = r.status !== status || (r.status === "break" && r.kind !== breakInfo?.kind);
    if (differs) {
      applyLocal(r);
      void qc.invalidateQueries({ queryKey: clockEventsQuery.queryKey });
    }
  }, [sync, remote.data, rizeUnsynced, status, breakInfo?.kind, qc]);

  const dispatchSync = (action: ClockAction, atMs: number) => {
    const { kind, breakKind } = parseClockAction(action);
    const optimistic: ClockEvent = { kind, breakKind, at: atMs, source: "panel" };
    qc.setQueryData<ClockEvent[]>(clockEventsQuery.queryKey, (prev) => [...(prev ?? []), optimistic]);
    void logClockEvent({ data: action })
      .then(() => qc.invalidateQueries({ queryKey: clockEventsQuery.queryKey }))
      .catch(() => { /* local optimistic event stays in cache */ });
    pendingAction.current = action;
    rizeMutation.mutate(action);
  };

  useEffect(() => {
    if (sync) return;
    try {
      const saved = JSON.parse(localStorage.getItem(BREAK_STORAGE_KEY) ?? "null");
      if (saved?.kind && typeof saved.startedAt === "number") { setBreakInfo(saved); setStatus("break"); }
    } catch { /* ignore */ }
  }, [sync]);
  const changeStatus = (s: WorkStatus) => {
    setPicking(false);
    if (s === "break") return;
    const atMs = Date.now();
    applyLocal({ status: s, kind: null, startedAt: s === "in" ? atMs : null });
    if (sync) dispatchSync(s, atMs);
    else localStorage.removeItem(BREAK_STORAGE_KEY);
  };
  const startBreak = (kind: BreakKind) => {
    const atMs = Date.now();
    const info = { kind, startedAt: atMs };
    setPicking(false);
    applyLocal({ status: "break", ...info });
    if (sync) dispatchSync(`break:${kind}`, atMs);
    else localStorage.setItem(BREAK_STORAGE_KEY, JSON.stringify(info));
  };

  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (status !== "in" || shiftStart != null) return;
    const t = setInterval(() => setShiftSec((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [status, shiftStart]);

  const shown = shiftStart != null && now ? Math.max(0, Math.floor((now.getTime() - shiftStart) / 1000)) : shiftSec;
  const time = now ? now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "--:--";
  const date = now ? now.toLocaleDateString([], { weekday: "long", month: "short", day: "numeric" }) : "";
  const h = Math.floor(shown / 3600), m = Math.floor((shown % 3600) / 60), s = shown % 60;
  const timer = `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;

  return {
    status, setStatus: changeStatus, lights,
    breakInfo, picking, openBreakPicker: () => setPicking(true), cancelBreakPicker: () => setPicking(false), startBreak,
    nowMs: now?.getTime() ?? 0, setLights, preset,
    setPreset: (p: string) => { setPreset(p); setLights(p !== "night" ? true : lights); },
    tasks, toggleTask: (id: string) => setTasks((ts) => ts.map((t) => (t.id === id ? { ...t, done: !t.done } : t))),
    time, date, timer, rizeUnsynced,
  };
}
export type Panel = ReturnType<typeof usePanel>;
