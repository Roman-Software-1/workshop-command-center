import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronDown, ChevronUp, X } from "lucide-react";
import { toast } from "sonner";
import { validateQuickTimeEdit, type ClockEvent, type QuickTimeTarget } from "@/lib/clock-log";
import { addClockEvent, updateClockEvent } from "@/lib/clock-log.functions";
import { clockEventsQuery } from "@/lib/clock-log.queries";

const MINUTE_MS = 60_000;
const HOUR_MS = 3_600_000;

function floorMinute(ms: number): number {
  return Math.floor(ms / MINUTE_MS) * MINUTE_MS;
}

export function useRepeat(action: () => void) {
  const actionRef = useRef(action);
  actionRef.current = action;
  const delayRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stop = () => {
    if (delayRef.current) { clearTimeout(delayRef.current); delayRef.current = null; }
    if (intervalRef.current) { clearInterval(intervalRef.current); intervalRef.current = null; }
  };

  useEffect(() => stop, []);

  const start = () => {
    stop();
    actionRef.current();
    delayRef.current = setTimeout(() => {
      intervalRef.current = setInterval(() => actionRef.current(), 80);
    }, 350);
  };

  return {
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); start(); },
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: stop,
  };
}

export function TimeEditSheet({
  target,
  events,
  onClose,
}: {
  target: QuickTimeTarget;
  events: ClockEvent[];
  onClose: () => void;
}) {
  const [ms, setMs] = useState(() => floorMinute(target.initialMs));
  const qc = useQueryClient();
  const addFn = useServerFn(addClockEvent);
  const updateFn = useServerFn(updateClockEvent);

  const d = new Date(ms);
  const hours24 = d.getHours();
  const minutes = d.getMinutes();
  const isPm = hours24 >= 12;
  const hour12 = hours24 % 12 || 12;

  const step = (deltaMs: number) => setMs((prev) => floorMinute(prev + deltaMs));
  const toggleMeridiem = () => setMs((prev) => floorMinute(prev + (new Date(prev).getHours() >= 12 ? -12 : 12) * HOUR_MS));

  const hrUp = useRepeat(() => step(HOUR_MS));
  const hrDown = useRepeat(() => step(-HOUR_MS));
  const minUp = useRepeat(() => step(MINUTE_MS));
  const minDown = useRepeat(() => step(-MINUTE_MS));

  const error = validateQuickTimeEdit(events, target, ms, Date.now());

  const save = useMutation({
    mutationFn: async () => {
      const iso = new Date(ms).toISOString();
      if (target.mode === "edit") {
        return updateFn({ data: { id: target.event.id, kind: target.kind, breakKind: null, at: iso } });
      }
      return addFn({ data: { action: target.kind, at: iso } });
    },
    onSuccess: () => {
      toast.success(target.kind === "in" ? "Clock-in time saved" : "Clock-out time saved");
      void qc.invalidateQueries({ queryKey: clockEventsQuery.queryKey });
      onClose();
    },
    onError: () => toast.error("Could not save time"),
  });

  const title = target.kind === "in"
    ? (target.mode === "edit" ? "Edit clock-in time" : "Add clock-in time")
    : (target.mode === "edit" ? "Edit clock-out time" : "Set clock-out time");
  const accent = target.kind === "in" ? "var(--status-in)" : "var(--status-out)";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-background/75 p-4 backdrop-blur-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex w-full max-w-[440px] flex-col gap-4 rounded-2xl border border-border bg-card p-5 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-mono text-lg font-bold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close time editor"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-border text-muted-foreground hover:text-foreground active:scale-95"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex items-center justify-center gap-3 py-1">
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              aria-label="Increase hour"
              {...hrUp}
              className="flex h-14 w-24 select-none items-center justify-center rounded-xl border border-border bg-[var(--tile-raised)] text-foreground active:scale-95"
            >
              <ChevronUp className="h-7 w-7" />
            </button>
            <div className="font-mono text-5xl font-extrabold tabular-nums leading-none">{String(hour12).padStart(2, "0")}</div>
            <button
              type="button"
              aria-label="Decrease hour"
              {...hrDown}
              className="flex h-14 w-24 select-none items-center justify-center rounded-xl border border-border bg-[var(--tile-raised)] text-foreground active:scale-95"
            >
              <ChevronDown className="h-7 w-7" />
            </button>
          </div>

          <div className="font-mono text-5xl font-extrabold leading-none text-muted-foreground">:</div>

          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              aria-label="Increase minute"
              {...minUp}
              className="flex h-14 w-24 select-none items-center justify-center rounded-xl border border-border bg-[var(--tile-raised)] text-foreground active:scale-95"
            >
              <ChevronUp className="h-7 w-7" />
            </button>
            <div className="font-mono text-5xl font-extrabold tabular-nums leading-none">{String(minutes).padStart(2, "0")}</div>
            <button
              type="button"
              aria-label="Decrease minute"
              {...minDown}
              className="flex h-14 w-24 select-none items-center justify-center rounded-xl border border-border bg-[var(--tile-raised)] text-foreground active:scale-95"
            >
              <ChevronDown className="h-7 w-7" />
            </button>
          </div>

          <button
            type="button"
            onClick={toggleMeridiem}
            aria-label="Toggle AM or PM"
            className="ml-1 flex h-20 w-20 select-none items-center justify-center rounded-xl border border-border bg-[var(--tile-raised)] font-mono text-2xl font-extrabold text-foreground active:scale-95"
          >
            {isPm ? "PM" : "AM"}
          </button>
        </div>

        <div className="grid grid-cols-5 gap-2">
          {([-15, -5, 0, 5, 15] as const).map((delta) => (
            <button
              key={delta}
              type="button"
              onClick={() => (delta === 0 ? setMs(floorMinute(Date.now())) : step(delta * MINUTE_MS))}
              className="h-11 rounded-lg border border-border bg-[var(--tile-raised)] font-mono text-sm font-bold text-foreground active:scale-95"
            >
              {delta === 0 ? "Now" : delta > 0 ? `+${delta}m` : `${delta}m`}
            </button>
          ))}
        </div>

        {error && (
          <div role="alert" className="text-center font-mono text-xs font-semibold text-[var(--status-out)]">
            {error}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="h-12 rounded-xl border border-border font-mono text-sm font-bold uppercase tracking-wider text-muted-foreground active:scale-95"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={Boolean(error) || save.isPending}
            onClick={() => save.mutate()}
            style={{ backgroundColor: accent }}
            className="h-12 rounded-xl font-mono text-sm font-bold uppercase tracking-wider text-primary-foreground active:scale-95 disabled:opacity-35"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}