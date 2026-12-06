import { useMemo, useState } from "react";
import { Trash2 } from "lucide-react";
import type { ClockAction } from "@/lib/rize-session";
import { WheelPicker, type WheelItem } from "./WheelPicker";

const DAY_MS = 86_400_000;
const HOURS: WheelItem<number>[] = Array.from({ length: 12 }, (_, i) => ({
  value: i + 1,
  label: String(i + 1).padStart(2, "0"),
}));
const MINUTES: WheelItem<number>[] = Array.from({ length: 60 }, (_, i) => ({
  value: i,
  label: String(i).padStart(2, "0"),
}));
const PERIODS: WheelItem<"AM" | "PM">[] = [
  { value: "AM", label: "AM" },
  { value: "PM", label: "PM" },
];
const BREAK_KINDS: { value: ClockAction; label: string }[] = [
  { value: "break:bathroom", label: "Bathroom" },
  { value: "break:coffee", label: "Coffee" },
  { value: "break:general", label: "General" },
];

function startOfLocalDay(ms: number): Date {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function fmtDay(d: Date): string {
  return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

export function TimeEntryEditor({
  initial,
  busy,
  onSave,
  onDelete,
  onClose,
}: {
  initial: { id?: string; action: ClockAction; atMs: number };
  busy: boolean;
  onSave: (action: ClockAction, atIso: string) => void;
  onDelete?: () => void;
  onClose: () => void;
}) {
  const [action, setAction] = useState<ClockAction>(initial.action);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const days = useMemo(() => {
    const today = startOfLocalDay(Date.now());
    const initDay = startOfLocalDay(initial.atMs);
    const earliest = Math.min(today.getTime() - 30 * DAY_MS, initDay.getTime());
    const list: WheelItem<string>[] = [];
    for (let t = earliest; t <= today.getTime(); t += DAY_MS) {
      const d = new Date(t);
      list.push({ value: dayKey(d), label: fmtDay(d) });
    }
    return list;
  }, [initial.atMs]);

  const initDate = new Date(initial.atMs);
  const initDayKey = dayKey(initDate);
  const [dayIdx, setDayIdx] = useState(() => {
    const found = days.findIndex((d) => d.value === initDayKey);
    return found >= 0 ? found : days.length - 1;
  });
  const initH24 = initDate.getHours();
  const [hourIdx, setHourIdx] = useState(() => ((initH24 % 12) || 12) - 1);
  const [minIdx, setMinIdx] = useState(() => initDate.getMinutes());
  const [periodIdx, setPeriodIdx] = useState(() => (initH24 >= 12 ? 1 : 0));

  const isBreak = action.startsWith("break:");

  const jumpDay = (offsetFromToday: number) => {
    const target = Math.max(0, Math.min(days.length - 1, days.length - 1 + offsetFromToday));
    setDayIdx(target);
  };

  const handleSave = () => {
    const chosenDay = days[dayIdx]?.value;
    if (!chosenDay) return;
    const [y, m, d] = chosenDay.split("-").map(Number);
    const h12 = HOURS[hourIdx]?.value ?? 12;
    const min = MINUTES[minIdx]?.value ?? 0;
    const isPm = periodIdx === 1;
    const h24 = (h12 % 12) + (isPm ? 12 : 0);
    const iso = new Date(y!, m! - 1, d!, h24, min, 0, 0).toISOString();
    onSave(action, iso);
  };

  const chip = (active: boolean, tone?: string) =>
    `flex h-14 flex-1 items-center justify-center rounded-xl border font-mono text-sm font-bold uppercase tracking-wider active:scale-95 ${
      active
        ? tone ?? "border-primary bg-primary text-primary-foreground"
        : "border-border bg-[var(--tile-raised)] text-foreground"
    }`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={initial.id ? "Edit time entry" : "Add time entry"}
      onClick={onClose}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-background/80 p-4 backdrop-blur-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex w-full max-w-[660px] flex-col gap-4 rounded-2xl border border-border bg-card p-5 shadow-2xl"
      >
        <div className="flex gap-2">
          <button type="button" onClick={() => setAction("in")} className={chip(action === "in", "border-[var(--status-in)] bg-[var(--status-in)] text-primary-foreground")}>
            Clock in
          </button>
          <button type="button" onClick={() => setAction(isBreak ? action : "break:general")} className={chip(isBreak, "border-[var(--status-break)] bg-[var(--status-break)] text-primary-foreground")}>
            Break
          </button>
          <button type="button" onClick={() => setAction("out")} className={chip(action === "out", "border-[var(--status-out)] bg-[var(--status-out)] text-primary-foreground")}>
            Clock out
          </button>
        </div>

        {isBreak && (
          <div className="flex gap-2">
            {BREAK_KINDS.map((b) => (
              <button
                key={b.value}
                type="button"
                onClick={() => setAction(b.value)}
                className={`flex h-11 flex-1 items-center justify-center rounded-lg border font-mono text-xs font-bold uppercase tracking-wider active:scale-95 ${
                  action === b.value
                    ? "border-[var(--status-break)] bg-[var(--status-break)]/20 text-foreground"
                    : "border-border bg-background text-muted-foreground"
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>
        )}

        <div className="flex items-center justify-center gap-3">
          <WheelPicker items={days} index={dayIdx} onChange={setDayIdx} ariaLabel="Date" widthClass="w-[170px]" />
          <WheelPicker items={HOURS} index={hourIdx} onChange={setHourIdx} wrap ariaLabel="Hour" widthClass="w-[88px]" />
          <span className="font-mono text-2xl font-bold text-muted-foreground">:</span>
          <WheelPicker items={MINUTES} index={minIdx} onChange={setMinIdx} wrap ariaLabel="Minute" widthClass="w-[88px]" />
          <WheelPicker items={PERIODS} index={periodIdx} onChange={setPeriodIdx} ariaLabel="AM or PM" widthClass="w-[80px]" />
        </div>

        <div className="flex justify-center gap-2">
          <button type="button" onClick={() => jumpDay(0)} className="h-11 rounded-lg border border-border bg-[var(--tile-raised)] px-4 font-mono text-xs font-bold uppercase tracking-wider text-foreground active:scale-95">
            Today
          </button>
          <button type="button" onClick={() => jumpDay(-1)} className="h-11 rounded-lg border border-border bg-[var(--tile-raised)] px-4 font-mono text-xs font-bold uppercase tracking-wider text-foreground active:scale-95">
            Yesterday
          </button>
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          {onDelete ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => (confirmDelete ? onDelete() : setConfirmDelete(true))}
              className={`flex h-14 items-center gap-2 rounded-xl border px-4 font-mono text-sm font-bold uppercase tracking-wider active:scale-95 disabled:opacity-40 ${
                confirmDelete
                  ? "border-[var(--status-out)] bg-[var(--status-out)] text-primary-foreground"
                  : "border-border text-muted-foreground"
              }`}
            >
              <Trash2 className="h-4 w-4" />
              {confirmDelete ? "Confirm delete" : "Delete"}
            </button>
          ) : <div />}

          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="h-14 rounded-xl border border-border bg-[var(--tile-raised)] px-5 font-mono text-sm font-bold uppercase tracking-wider text-foreground active:scale-95">
              Cancel
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleSave}
              className="h-14 rounded-xl bg-[var(--status-in)] px-7 font-mono text-sm font-bold uppercase tracking-wider text-primary-foreground active:scale-95 disabled:opacity-40"
            >
              Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}