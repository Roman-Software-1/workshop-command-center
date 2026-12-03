import { useState } from "react";
import { Minus, Plus, X } from "lucide-react";
import {
  clampWeeklyHours,
  dailyGoalFromWeekly,
  formatGoalHours,
  GOAL_STEP,
  MAX_WEEKLY_HOURS,
  MIN_WEEKLY_HOURS,
  monthlyGoalFromWeekly,
  normalizeWorkDays,
  weeklyGoalFromMonthly,
  WORK_DAY_OPTIONS,
} from "@/lib/goals";

export type GoalTab = "week" | "month";

export function GoalDialog({
  initialTab,
  weeklyHours,
  workDays: initialWorkDays,
  monthYear,
  monthIndex,
  monthShort,
  saving,
  onSave,
  onClose,
}: {
  initialTab: GoalTab;
  weeklyHours: number;
  workDays: number[];
  monthYear: number;
  monthIndex: number;
  monthShort: string;
  saving: boolean;
  onSave: (next: { weeklyHours: number; workDays: number[] }) => Promise<void>;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<GoalTab>(initialTab);
  const [weekly, setWeekly] = useState(() => clampWeeklyHours(weeklyHours));
  const [workDays, setWorkDays] = useState<number[]>(() => normalizeWorkDays(initialWorkDays));

  const toggleDay = (day: number) => {
    setWorkDays((prev) => {
      if (prev.includes(day)) {
        if (prev.length <= 1) return prev;
        return prev.filter((d) => d !== day);
      }
      return [...prev, day].sort((a, b) => a - b);
    });
  };

  const daily = dailyGoalFromWeekly(weekly, workDays);
  const monthly = monthlyGoalFromWeekly(weekly, monthYear, monthIndex, workDays);
  const minMonthly = monthlyGoalFromWeekly(MIN_WEEKLY_HOURS, monthYear, monthIndex, workDays);
  const maxMonthly = monthlyGoalFromWeekly(MAX_WEEKLY_HOURS, monthYear, monthIndex, workDays);

  const step = (dir: -1 | 1) => {
    if (tab === "week") {
      setWeekly((w) => clampWeeklyHours(w + dir * GOAL_STEP));
    } else {
      const nextMonthly = Math.min(maxMonthly, Math.max(minMonthly, Math.round((monthly + dir * GOAL_STEP) * 2) / 2));
      setWeekly(weeklyGoalFromMonthly(nextMonthly, monthYear, monthIndex, workDays));
    }
  };

  const displayVal = tab === "week" ? weekly.toFixed(1) : monthly.toFixed(1);
  const canMinus = tab === "week" ? weekly > MIN_WEEKLY_HOURS : monthly > minMonthly;
  const canPlus = tab === "week" ? weekly < MAX_WEEKLY_HOURS : monthly < maxMonthly;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Edit hours goal"
      onClick={onClose}
      className="music-scrim fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="music-card relative w-[360px] rounded-2xl border border-border p-5 font-mono shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <div className="flex rounded-lg border border-border bg-muted/50 p-0.5 text-xs uppercase tracking-[0.2em]">
            {(["week", "month"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`rounded-md px-3 py-1 transition-colors ${tab === t ? "bg-[var(--status-in)] font-bold text-primary-foreground" : "text-muted-foreground"}`}
              >
                {t === "week" ? "Weekly" : "Monthly"}
              </button>
            ))}
          </div>
          <button
            type="button"
            aria-label="Close goal editor"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-muted text-foreground active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 flex items-center justify-between gap-3">
          <button
            type="button"
            aria-label="Decrease goal"
            disabled={!canMinus || saving}
            onClick={() => step(-1)}
            className="flex h-14 w-14 items-center justify-center rounded-xl border border-border bg-muted text-foreground active:scale-95 disabled:opacity-40"
          >
            <Minus className="h-6 w-6" />
          </button>
          <div className="text-center">
            <div className="text-4xl font-extrabold tabular-nums">{displayVal}h</div>
            <div className="mt-1 text-xs text-muted-foreground">
              = {formatGoalHours(daily)}/day · {tab === "week" ? `${formatGoalHours(monthly)} in ${monthShort}` : `${formatGoalHours(weekly)}/week`}
            </div>
          </div>
          <button
            type="button"
            aria-label="Increase goal"
            disabled={!canPlus || saving}
            onClick={() => step(1)}
            className="flex h-14 w-14 items-center justify-center rounded-xl border border-border bg-muted text-foreground active:scale-95 disabled:opacity-40"
          >
            <Plus className="h-6 w-6" />
          </button>
        </div>

        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
            <span>Work days</span>
            <span>{workDays.length}d / week</span>
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {WORK_DAY_OPTIONS.map((opt) => {
              const active = workDays.includes(opt.day);
              return (
                <button
                  key={opt.day}
                  type="button"
                  aria-label={opt.name}
                  aria-pressed={active}
                  disabled={saving}
                  onClick={() => toggleDay(opt.day)}
                  className={`h-10 rounded-lg border text-sm font-bold transition-colors active:scale-95 ${
                    active
                      ? "border-[var(--status-in)] bg-[var(--status-in)] text-primary-foreground"
                      : "border-border bg-muted/50 text-muted-foreground"
                  }`}
                >
                  {opt.short}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="h-11 rounded-lg border border-border bg-muted/60 text-sm uppercase tracking-wider text-foreground active:scale-95"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => onSave({ weeklyHours: weekly, workDays })}
            className="h-11 rounded-lg bg-[var(--status-in)] text-sm font-bold uppercase tracking-wider text-primary-foreground active:scale-95 disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}