import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { BarChart2, Settings, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import { daylightFor, minutesInZone, type DayLight } from "@/lib/sun";
import { heatColor, LOCATION, STATUS_LABEL, fmtMin, fmtHMS } from "@/lib/panel-data";
import { DEFAULT_WORK_DAYS, dailyGoalFromWeekly, formatGoalHours, monthlyGoalFromWeekly, type ChartMode, type ChartRange, type PanelGoals } from "@/lib/goals";
import { setPanelGoals } from "@/lib/goals.functions";
import { panelGoalsQuery } from "@/lib/goals.queries";
import { workshopDate, type RizeDay, type RizeMetrics, type RizeResult } from "@/lib/rize-summary";
import { localClockMetrics, localWorkTotals, resolveQuickTimeTarget, type ClockEvent, type QuickTimeTarget } from "@/lib/clock-log";
import type { Panel } from "./usePanel";
import { IndicatorLight } from "./IndicatorLights";
import { SpotifyWidget } from "./SpotifyWidget";
import { AccountButton } from "@/components/account/AccountButton";
import { BreakOverlay, BreakPicker } from "./BreakOverlay";
import { GoalDialog, type GoalTab } from "./GoalDialog";
import { SettingsModal } from "./SettingsModal";
import { TimeEditSheet } from "./TimeEditSheet";
import { BREAK_LABEL } from "@/lib/break";
import { useLed } from "@/lib/led";
import { LedPill } from "./LedPill";
import { LedModal } from "./LedModal";

const SETTINGS_HOLD_MS = 3000;
const SINGLE_HOLD_MS = 800;

// A: Instrument panel — thin rules, mono numerals, gauge feel.
export function VariantA({ p, goals, events = [] }: { p: Panel; rize?: RizeResult; rizeUpdatedAt?: number; goals: PanelGoals; events?: ClockEvent[] }) {
  const [ledOpen, setLedOpen] = useState(false);
  const [goalTab, setGoalTab] = useState<GoalTab | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<QuickTimeTarget | null>(null);
  const [holdProgress, setHoldProgress] = useState<number | null>(null);
  const [singleHold, setSingleHold] = useState<{ side: "in" | "out"; progress: number } | null>(null);
  const inPtrs = useRef(new Set<number>());
  const outPtrs = useRef(new Set<number>());
  const holdRaf = useRef<number | null>(null);
  const singleHoldRaf = useRef<number | null>(null);
  const suppressClick = useRef(false);
  const ledCtl = useLed(ledOpen);
  const queryClient = useQueryClient();
  const saveGoalFn = useServerFn(setPanelGoals);
  const weeklyGoal = goals.weeklyHours;
  const workDays = goals.workDays ?? [...DEFAULT_WORK_DAYS];
  const chartMode = goals.chartMode;
  const range = goals.chartRange;
  const saveGoal = useMutation({
    mutationFn: (patch: { weeklyHours?: number; workDays?: number[]; chartMode?: ChartMode; chartRange?: ChartRange }) =>
      saveGoalFn({ data: patch }),
    onMutate: (patch) => {
      const prev = queryClient.getQueryData<PanelGoals>(panelGoalsQuery.queryKey);
      if (prev) queryClient.setQueryData<PanelGoals>(panelGoalsQuery.queryKey, { ...prev, ...patch });
      return { prev };
    },
    onSuccess: (res) => {
      queryClient.setQueryData(panelGoalsQuery.queryKey, res);
      setGoalTab(null);
    },
    onError: (_err, _patch, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(panelGoalsQuery.queryKey, ctx.prev);
      toast.error("Could not save settings");
    },
  });
  const pickRange = (next: ChartRange) => {
    if (next !== range) saveGoal.mutate({ chartRange: next });
  };
  const toggleChart = () => {
    saveGoal.mutate({ chartMode: chartMode === "line" ? "bar" : "line" });
  };

  const cancelHold = () => {
    if (holdRaf.current != null) {
      cancelAnimationFrame(holdRaf.current);
      holdRaf.current = null;
    }
    setHoldProgress(null);
  };

  const cancelSingleHold = () => {
    if (singleHoldRaf.current != null) {
      cancelAnimationFrame(singleHoldRaf.current);
      singleHoldRaf.current = null;
    }
    setSingleHold(null);
  };

  useEffect(() => () => { cancelHold(); cancelSingleHold(); }, []);

  const onClockPointerDown = (s: "in" | "out", e: React.PointerEvent<HTMLButtonElement>) => {
    (s === "in" ? inPtrs : outPtrs).current.add(e.pointerId);
    if (inPtrs.current.size > 0 && outPtrs.current.size > 0 && holdRaf.current == null) {
      cancelSingleHold();
      suppressClick.current = true;
      const startedAt = performance.now();
      const tick = (now: number) => {
        const pct = Math.min(1, (now - startedAt) / SETTINGS_HOLD_MS);
        setHoldProgress(pct);
        if (pct >= 1) {
          holdRaf.current = null;
          setHoldProgress(null);
          inPtrs.current.clear();
          outPtrs.current.clear();
          setSettingsOpen(true);
          return;
        }
        holdRaf.current = requestAnimationFrame(tick);
      };
      setHoldProgress(0);
      holdRaf.current = requestAnimationFrame(tick);
      return;
    }
    if ((inPtrs.current.size > 0) !== (outPtrs.current.size > 0) && singleHoldRaf.current == null) {
      const startedAt = performance.now();
      const tick = (now: number) => {
        const pct = Math.min(1, (now - startedAt) / SINGLE_HOLD_MS);
        setSingleHold({ side: s, progress: pct });
        if (pct >= 1) {
          singleHoldRaf.current = null;
          setSingleHold(null);
          suppressClick.current = true;
          inPtrs.current.clear();
          outPtrs.current.clear();
          setEditTarget(resolveQuickTimeTarget(events, s, p.nowMs || Date.now()));
          return;
        }
        singleHoldRaf.current = requestAnimationFrame(tick);
      };
      setSingleHold({ side: s, progress: 0 });
      singleHoldRaf.current = requestAnimationFrame(tick);
    }
  };

  const onClockPointerEnd = (s: "in" | "out", e: React.PointerEvent<HTMLButtonElement>) => {
    (s === "in" ? inPtrs : outPtrs).current.delete(e.pointerId);
    if (inPtrs.current.size === 0 || outPtrs.current.size === 0) cancelHold();
    if ((s === "in" ? inPtrs : outPtrs).current.size === 0) cancelSingleHold();
    if (inPtrs.current.size === 0 && outPtrs.current.size === 0 && suppressClick.current) {
      setTimeout(() => { suppressClick.current = false; }, 0);
    }
  };

  // Pure internal clock log metrics — independent of Rize.
  const nowMs = p.nowMs || Date.now();
  const today = workshopDate(new Date(nowMs));
  const local = localWorkTotals(events, nowMs);
  const computed = localClockMetrics(local, today);
  const metrics = computed.metrics;
  const days = metrics.fortnight.slice(-range);
  const month = metrics.month;
  const dailyGoal = dailyGoalFromWeekly(weeklyGoal, workDays);
  const monthGoal = monthlyGoalFromWeekly(weeklyGoal, month.year, month.month, workDays);
  const monthShort = month.label.slice(0, 3);
  const minutes = (value: number | undefined) => value === undefined ? "—" : fmtMin(value);
  const worked = fmtHMS(Math.floor(computed.todayWorkSec));
  return (
    <div className="flex h-full">
    <div className="flex h-full min-w-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col">
        <section className="flex min-h-0 flex-1 flex-col">
          {/* Hero: clock + hours worked */}
          <div className="grid grid-cols-[1.12fr_0.88fr] divide-x divide-border border-b border-border">
            <div className="relative flex items-center gap-5 px-6 py-2.5">
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                aria-label="Open settings"
                title="Settings"
                className="absolute left-1.5 top-1.5 flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground/10 transition-colors hover:text-muted-foreground/70 active:text-foreground"
              >
                <Settings className="h-3.5 w-3.5" />
              </button>
              <div className="flex flex-1 flex-col items-center text-center">
                <Label>Hours worked</Label>
                <div className="flex items-baseline whitespace-nowrap font-mono leading-none tabular-nums">
                  <span className="text-6xl font-extrabold tracking-tight">{worked.h}</span>
                  <span className="ml-0.5 mr-2.5 text-2xl font-semibold text-muted-foreground">h</span>
                  <span className="text-6xl font-extrabold tracking-tight">{worked.m}</span>
                  <span className="ml-0.5 mr-2.5 text-2xl font-semibold text-muted-foreground">m</span>
                  <span className="text-2xl font-bold text-muted-foreground">{worked.s}</span>
                  <span className="ml-0.5 text-sm font-semibold text-muted-foreground/70">s</span>
                </div>
                <div className="mt-2 font-mono text-base text-muted-foreground">
                  Break <span className="text-[var(--status-break)]">{minutes(metrics?.today.breakMin)}</span>
                </div>
              </div>
              <div className="flex w-[136px] shrink-0 flex-col gap-2">
                <ProgressTile label="Week" value={metrics?.weekHours} goal={weeklyGoal} onClick={() => setGoalTab("week")} />
                <ProgressTile label="Month" value={metrics?.monthHours} goal={monthGoal} onClick={() => setGoalTab("month")} />
              </div>
            </div>
            <div className="flex items-center justify-between gap-3 px-5 py-2.5">
              <div className="flex flex-1 flex-col items-center justify-center text-center">
                <div className="font-mono text-4xl font-extrabold leading-none">{p.time}</div>
                <div className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">{p.date}<AccountButton /></div>
                <div className="mt-3 flex items-center gap-2 font-mono text-xs uppercase tracking-[0.3em] text-primary">
                  <IndicatorLight className="h-2 w-2" />
                  {STATUS_LABEL[p.status]}{p.status === "break" && p.breakInfo ? ` · ${BREAK_LABEL[p.breakInfo.kind]}` : ""} · <span className="text-foreground">{p.timer}</span>
                </div>
              </div>
              <LedPill led={ledCtl.led} status={p.status} onClick={() => setLedOpen(true)} />
            </div>
          </div>

          <div className="grid shrink-0 grid-cols-3 gap-3 border-b border-border px-3 py-2">
            {(["in", "break", "out"] as const).map((s) => (
              <button
                key={s}
                onPointerDown={s === "break" ? undefined : (e) => onClockPointerDown(s, e)}
                onPointerUp={s === "break" ? undefined : (e) => onClockPointerEnd(s, e)}
                onPointerCancel={s === "break" ? undefined : (e) => onClockPointerEnd(s, e)}
                onPointerLeave={s === "break" ? undefined : (e) => onClockPointerEnd(s, e)}
                onClick={() => {
                  if (s !== "break" && suppressClick.current) return;
                  if (s === "break") p.openBreakPicker();
                  else p.setStatus(s);
                }}
                style={{ "--c": `var(--status-${s})` } as React.CSSProperties}
                className={`relative flex h-11 select-none items-center justify-center gap-2 rounded-md border-2 font-mono text-base uppercase transition-all active:scale-95 ${p.status === s ? "border-[var(--c)] bg-[var(--c)] text-primary-foreground shadow-[0_0_20px_-2px_var(--c)]" : "border-[var(--c)]/40 text-[var(--c)]"}`}
              >
                {singleHold?.side === s && singleHold.progress > 0.15 && (
                  <svg width="18" height="18" viewBox="0 0 20 20" className="-rotate-90" aria-hidden="true">
                    <circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2.5" />
                    <circle
                      cx="10"
                      cy="10"
                      r="7"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeDasharray={2 * Math.PI * 7}
                      strokeDashoffset={2 * Math.PI * 7 * (1 - singleHold.progress)}
                    />
                  </svg>
                )}
                {s === "in" ? "Clock in" : s === "break" ? "Break" : "Clock out"}
              </button>
            ))}
          </div>

          <div className="grid min-h-0 flex-1 grid-cols-[1fr_360px] divide-x divide-border border-b border-border">
          <div className="flex min-h-0 flex-col px-6 pt-3 pb-2">
            <div className="flex items-center justify-between gap-2">
              <Label>Last {range} days · hours</Label>
              <div className="mb-2 flex items-center gap-2">
                <span className="font-mono text-xs text-muted-foreground">
                  {metrics ? `${days.reduce((t, d) => t + (d.h ?? 0), 0).toFixed(1)}h` : "—"} / {formatGoalHours(weeklyGoal * (range / 7))} goal
                </span>
                <div className="flex overflow-hidden rounded border border-border bg-[var(--tile-raised)] font-mono text-[10px] uppercase">
                  {([7, 14] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => pickRange(r)}
                      aria-pressed={range === r}
                      title={`Show the last ${r} days`}
                      className={`px-1.5 py-0.5 transition-colors ${range === r ? "bg-[var(--status-in)] font-bold text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
                    >
                      {r}d
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={toggleChart}
                  aria-label={chartMode === "line" ? "Switch to bar chart" : "Switch to line chart"}
                  title={chartMode === "line" ? "Switch to bar chart" : "Switch to line chart"}
                  className="flex h-6 w-6 items-center justify-center rounded border border-border bg-[var(--tile-raised)] text-muted-foreground transition-colors hover:text-foreground active:scale-95"
                >
                  {chartMode === "line" ? <BarChart2 className="h-3.5 w-3.5" /> : <TrendingUp className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>
            {chartMode === "line" ? <WeekChart days={days} dailyGoal={dailyGoal} range={range} /> : <WeekBars days={days} dailyGoal={dailyGoal} range={range} />}
          </div>
            <MonthHeatmap month={month} available={metrics !== null} />
          </div>

          <div className="grid shrink-0 grid-cols-4 border-b border-border font-mono">
            <Gauge k="Tasks" v="—" />
            <Gauge k="Focus time" v="—" />
            <Gauge k="Focus score" v="—" />
            <Gauge k="Meeting time" v="—" />
          </div>
          <div className="shrink-0 px-4 py-2"><SpotifyWidget /></div>
        </section>
      </div>
    </div>
    <div className="flex w-[84px] shrink-0 border-l border-border px-2 py-3"><DaylightBar /></div>
    {holdProgress !== null && <SettingsHoldIndicator progress={holdProgress} />}
    {settingsOpen && <SettingsModal events={events} onClose={() => setSettingsOpen(false)} />}
    {editTarget && <TimeEditSheet target={editTarget} events={events} onClose={() => setEditTarget(null)} />}
    {p.picking && <BreakPicker onPick={p.startBreak} onCancel={p.cancelBreakPicker} />}
    {p.status === "break" && p.breakInfo && !p.picking && (
      <BreakOverlay kind={p.breakInfo.kind} startedAt={p.breakInfo.startedAt} now={Math.max(p.nowMs, p.breakInfo.startedAt)} onResume={() => p.setStatus("in")} onClockOut={() => p.setStatus("out")} />
    )}
    {goalTab && (
      <GoalDialog
        initialTab={goalTab}
        weeklyHours={weeklyGoal}
        workDays={workDays}
        monthYear={month.year}
        monthIndex={month.month}
        monthShort={monthShort}
        saving={saveGoal.isPending}
        onSave={(next) => saveGoal.mutateAsync(next).then(() => undefined)}
        onClose={() => setGoalTab(null)}
      />
    )}
      {ledOpen && (
        <LedModal
          led={ledCtl.led}
          presets={ledCtl.presets}
          device={ledCtl.device}
          reported={ledCtl.reported}
          sync={ledCtl.sync}
          browserOffline={ledCtl.browserOffline}
          status={p.status}
          onPatchImmediate={ledCtl.patchImmediate}
          onPatchDebounced={ledCtl.patchDebounced}
          onFlush={ledCtl.flushPending}
          onTurnOff={ledCtl.turnOff}
          onPreset={ledCtl.applyPreset}
          onSavePreset={ledCtl.savePreset}
          onUpdatePreset={ledCtl.updatePreset}
          onRenamePreset={ledCtl.renamePreset}
          onDuplicatePreset={ledCtl.duplicatePreset}
          onDeletePreset={ledCtl.deletePreset}
          onRotateToken={ledCtl.rotateToken}
          onRevokeToken={ledCtl.revokeToken}
          onSaveCalibration={ledCtl.saveCalibration}
          onProbeCalibration={ledCtl.probeCalibration}
          onClose={() => setLedOpen(false)}
        />
      )}
    </div>
  );
}
const Label = ({ children }: { children: React.ReactNode }) => <div className="mb-2 font-mono text-xs uppercase tracking-[0.3em] text-muted-foreground">{children}</div>;
function ProgressTile({ label, value, goal, onClick }: { label: string; value: number | undefined; goal: number; onClick: () => void }) {
  const pct = Math.min(100, ((value ?? 0) / goal) * 100);
  const done = value !== undefined && value >= goal;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Edit ${label.toLowerCase()} goal`}
      className="relative w-full overflow-hidden rounded-md border border-border bg-[var(--tile-raised)] py-1.5 pl-3 pr-2.5 text-left font-mono transition-colors hover:border-foreground/30 active:scale-[0.98]"
    >
      <span className="absolute inset-y-0 left-0 w-[3px] bg-[var(--status-in)] shadow-[0_0_8px_var(--status-in)]" />
      <div className="text-[10px] uppercase tracking-[0.25em] text-[var(--status-in)]">{label}</div>
      <div className="flex items-baseline justify-between">
        <span className="text-lg font-extrabold leading-tight">{value === undefined ? "—" : `${value.toFixed(1)}h`}</span>
        <span className="text-[10px] text-muted-foreground">of {formatGoalHours(goal)}</span>
      </div>
      <div className="mt-1 h-1 rounded-full bg-muted">
        <div className="h-full rounded-full bg-[var(--status-in)]" style={{ width: `${pct}%`, filter: done ? "brightness(1.3)" : undefined }} />
      </div>
    </button>
  );
}
const Gauge = ({ k, v }: { k: string; v: string }) => (
  <div className="border-r border-border px-5 py-1.5 last:border-r-0"><div className="truncate text-[10px] uppercase tracking-[0.25em] text-muted-foreground">{k}</div><div className="text-2xl font-extrabold">{v}</div></div>
);

// Two-week views label bars with day-of-month numbers; the week view keeps weekday names.
function dayLabel(d: RizeDay, range: ChartRange): string {
  if (range === 7) return d.day;
  return d.day === "Today" ? "Today" : String(Number(d.date.slice(8)));
}

function WeekChart({ days, dailyGoal, range }: { days: RizeDay[]; dailyGoal: number; range: ChartRange }) {
  const W = 620, H = 200, pad = 26, max = Math.max(10, dailyGoal * 1.15, ...days.map((d) => d.h ?? 0));
  const step = (W - pad * 2) / (days.length - 1);
  const y = (h: number) => H - pad - (h / max) * (H - pad * 2);
  const pts = days.flatMap((d, i) => (d.h == null ? [] : [[pad + i * step, y(d.h)] as const]));
  const line = pts.map(([x, yy], i) => `${i ? "L" : "M"}${x},${yy}`).join(" ");
  const last = pts[pts.length - 1];
  const area = last ? `${line} L${last[0]},${H - pad} L${pad},${H - pad} Z` : "";
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" className="min-h-0 w-full flex-1">
      <defs>
        <linearGradient id="wk" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--status-in)" stopOpacity="0.45" />
          <stop offset="100%" stopColor="var(--status-in)" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0, max / 2, max].map((g) => (
        <g key={g}>
          <line x1={pad} x2={W - pad} y1={y(g)} y2={y(g)} stroke="var(--border)" />
          <text x={4} y={y(g) + 4} fontSize="11" fill="var(--muted-foreground)" fontFamily="monospace">{g.toFixed(0)}</text>
        </g>
      ))}
      <line x1={pad} x2={W - pad} y1={y(dailyGoal)} y2={y(dailyGoal)} stroke="var(--status-break)" strokeDasharray="6 6" />
      <path d={area} fill="url(#wk)" />
      <path d={line} fill="none" stroke="var(--status-in)" strokeWidth="3" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      {days.map((d, i) => (
        <g key={d.date}>
          {d.h != null && <circle cx={pad + i * step} cy={y(d.h)} r={i === pts.length - 1 ? 6 : 4} fill={i === pts.length - 1 ? "var(--status-in)" : "var(--background)"} stroke="var(--status-in)" strokeWidth="2" />}
          <text x={pad + i * step} y={H - 6} textAnchor="middle" fontSize={range === 14 ? 9 : 12} fill={d.h == null ? "var(--muted-foreground)" : "var(--foreground)"} fontFamily="monospace">{dayLabel(d, range)}</text>
        </g>
      ))}
    </svg>
  );
}

function WeekBars({ days, dailyGoal, range }: { days: RizeDay[]; dailyGoal: number; range: ChartRange }) {
  const W = 620, H = 200, padL = 26, padR = 14, padT = 18, padB = 24;
  const max = Math.max(10, dailyGoal * 1.15, ...days.map((d) => d.h ?? 0));
  const plotH = H - padT - padB;
  const y = (h: number) => H - padB - (h / max) * plotH;
  const slotW = (W - padL - padR) / days.length;
  const barW = Math.min(56, slotW * 0.86);
  const goalY = y(dailyGoal);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" className="min-h-0 w-full flex-1">
      {[0, max / 2, max].map((g) => (
        <g key={g}>
          <line x1={padL} x2={W - padR} y1={y(g)} y2={y(g)} stroke="var(--border)" />
          <text x={4} y={y(g) + 4} fontSize="11" fill="var(--muted-foreground)" fontFamily="monospace">{g.toFixed(0)}</text>
        </g>
      ))}
      <line x1={padL} x2={W - padR} y1={goalY} y2={goalY} stroke="var(--status-break)" strokeDasharray="6 6" />
      <text x={W - padR} y={Math.max(11, goalY - 4)} textAnchor="end" fontSize="10" fill="var(--status-break)" fontFamily="monospace">
        {formatGoalHours(dailyGoal)} goal
      </text>
      {days.map((d, i) => {
        const cx = padL + slotW * (i + 0.5);
        const val = d.h;
        const barH = val != null && val > 0 ? Math.max(2, (val / max) * plotH) : 0;
        const barY = H - padB - barH;
        const met = val != null && val >= dailyGoal;
        const inside = barH >= 18;
        return (
          <g key={d.date}>
            {barH > 0 && (
              <rect
                x={cx - barW / 2}
                y={barY}
                width={barW}
                height={barH}
                rx={4}
                fill="var(--status-in)"
                fillOpacity={met ? 0.95 : 0.42}
              />
            )}
            {val != null && (
              <text
                x={cx}
                y={inside ? barY + 13 : barY - 5}
                textAnchor="middle"
                fontSize={range === 14 ? 9 : 11}
                fontWeight="700"
                fill={inside && met ? "var(--primary-foreground)" : "var(--foreground)"}
                fontFamily="monospace"
              >
                {val === 0 ? "0" : val.toFixed(1)}
              </text>
            )}
            <text x={cx} y={H - 6} textAnchor="middle" fontSize={range === 14 ? 9 : 12} fill={val == null ? "var(--muted-foreground)" : "var(--foreground)"} fontFamily="monospace">
              {dayLabel(d, range)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function MonthHeatmap({ month, available }: { month: RizeMetrics["month"]; available: boolean }) {
  const first = new Date(Date.UTC(month.year, month.month, 1)).getUTCDay(); // 0=Sun
  const lead = (first + 6) % 7; // Monday-first
  const cells: (number | null | undefined)[] = [...Array(lead).fill(undefined), ...month.hours];
  const total = month.hours.reduce<number>((t, h) => t + (h ?? 0), 0);
  return (
    <div className="flex min-h-0 gap-3 px-5 pt-3 pb-2">
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-baseline justify-between"><Label>{month.label}</Label><span className="font-mono text-xs text-muted-foreground">{available ? `${total.toFixed(0)}h` : "—"}</span></div>
      <div className="relative min-h-0 flex-1">
      <div className="absolute inset-y-0 left-1/2 grid h-full -translate-x-1/2 grid-cols-7 grid-rows-7 gap-1 [aspect-ratio:1.15] font-mono text-[10px] text-muted-foreground">
        {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <div key={i} className="flex items-end justify-center leading-none">{d}</div>)}
        {cells.map((h, i) => (
          <div
            key={i}
            title={h != null ? `${month.label} ${i - lead + 1}: ${h.toFixed(1)}h` : undefined}
            className={`rounded-[4px] ${h === undefined ? "" : "border border-border"}`}
            style={h === undefined ? undefined : { background: h === null ? "transparent" : heatColor(h) }}
          />
        ))}
      </div>
      </div>
      <div className="flex shrink-0 items-center justify-end gap-1 pt-1 font-mono text-[10px] text-muted-foreground">
        Less
        {[1, 2, 3, 4, 5].map((l) => (
          <span key={l} className="h-3 w-3 rounded-[3px]" style={{ background: `var(--heat-${l})` }} />
        ))}
        More
      </div>
    </div>
    </div>
  );
}

function SettingsHoldIndicator({ progress }: { progress: number }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  return (
    <div
      role="status"
      aria-label="Opening settings"
      className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-background/45 backdrop-blur-sm"
    >
      <div className="flex flex-col items-center gap-2 rounded-2xl border border-border bg-card/95 px-6 py-5 shadow-2xl">
        <svg width="84" height="84" viewBox="0 0 84 84" className="-rotate-90">
          <circle cx="42" cy="42" r={r} fill="none" stroke="var(--border)" strokeWidth="6" />
          <circle
            cx="42"
            cy="42"
            r={r}
            fill="none"
            stroke="var(--status-in)"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - progress)}
          />
        </svg>
        <div className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">Hold for settings</div>
      </div>
    </div>
  );
}

function DaylightBar() {
  const [now, setNow] = useState<number | null>(null);
  const [sun, setSun] = useState<DayLight | null>(null);
  useEffect(() => {
    const tick = () => { const d = new Date(); setNow(minutesInZone(d, LOCATION.timeZone)); setSun(daylightFor(d, LOCATION)); };
    tick();
    const id = setInterval(tick, 60_000);
    return () => clearInterval(id);
  }, []);
  const D = 1440;
  const k = sun ?? { nauticalDawn: 330, civilDawn: 380, sunrise: 410, sunset: 990, civilDusk: 1020, nauticalDusk: 1060 };
  const rise = k.sunrise, set = k.sunset;
  const segs: [number, number, string][] = [
    [0, k.nauticalDawn, "--sky-night"], [k.nauticalDawn, k.civilDawn, "--sky-astro"], [k.civilDawn, rise, "--sky-blue"],
    [rise, set, "--sky-day"],
    [set, k.civilDusk, "--sky-cyan"], [k.civilDusk, k.nauticalDusk, "--sky-dusk"], [k.nauticalDusk, D, "--sky-twilight"],
  ];
  const hm = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
  const pc = (m: number) => `${(m / D) * 100}%`;
  return (
    <div className="flex w-full flex-col items-center font-mono">
      <div className="text-[9px] font-extrabold tracking-[0.2em] text-muted-foreground">DAYLIGHT</div>
      <div className="mt-0.5 text-base font-extrabold leading-none">{Math.floor((set - rise) / 60)}h{String((set - rise) % 60).padStart(2, "0")}</div>
      <div className="mt-0.5 text-[9px] leading-none text-muted-foreground">{hm(rise)}–{hm(set)}</div>
      <div className="my-1 text-xs leading-none text-[var(--sky-day)]">☀</div>
      <div className="flex min-h-0 w-full flex-1 gap-1.5">
        <div className="relative flex w-[30px] flex-col gap-[3px]">
          {segs.map(([a, b, c]) => {
            const past = c === "--sky-day" && now != null ? Math.max(0, Math.min(1, (now - a) / (b - a))) : 0;
            return (
              <div key={c} className="relative overflow-hidden rounded-[7px]" style={{ flexGrow: b - a, flexBasis: 0, background: `var(${c})` }}>
                {past > 0 && <div className="absolute inset-x-0 top-0 bg-background/55" style={{ height: `${past * 100}%` }} />}
              </div>
            );
          })}
          {now != null && (
            <div className="absolute -left-[5px] -translate-y-1/2" style={{ top: pc(now) }}>
              <div className="h-0 w-0 border-y-[4px] border-l-[6px] border-y-transparent border-l-foreground" />
            </div>
          )}
        </div>
        <div className="relative flex-1 text-[9px] font-bold text-muted-foreground">
          
          {[0, 4, 8, 12, 16, 20, 24].map((h) => <span key={h} className="absolute -translate-y-1/2 leading-none" style={{ top: pc(h * 60) }}>{String(h).padStart(2, "0")}</span>)}
          
        </div>
      </div>
      <div className="mt-1 text-xs leading-none text-[var(--sky-twilight)]">☾</div>
    </div>
  );
}
