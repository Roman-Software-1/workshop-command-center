import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Plus, Trash2, Check, X } from "lucide-react";
import { toast } from "sonner";
import type { ClockEvent } from "@/lib/clock-log";
import { addClockEvent, deleteClockEvent, updateClockEvent } from "@/lib/clock-log.functions";
import { clockEventsQuery } from "@/lib/clock-log.queries";
import type { ClockAction } from "@/lib/rize-session";

const ACTION_OPTIONS: { value: ClockAction; label: string }[] = [
  { value: "in", label: "Clock in" },
  { value: "break:general", label: "Break · General" },
  { value: "break:coffee", label: "Break · Coffee" },
  { value: "break:bathroom", label: "Break · Bathroom" },
  { value: "out", label: "Clock out" },
];

function toAction(ev: ClockEvent): ClockAction {
  if (ev.kind === "break") return `break:${ev.breakKind ?? "general"}`;
  return ev.kind;
}

function toLocalInput(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromLocalInput(val: string): string | null {
  const ms = Date.parse(val);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

export function SettingsModal({ events, onClose }: { events: ClockEvent[]; onClose: () => void }) {
  const qc = useQueryClient();
  const addFn = useServerFn(addClockEvent);
  const updateFn = useServerFn(updateClockEvent);
  const deleteFn = useServerFn(deleteClockEvent);

  const [adding, setAdding] = useState(false);
  const [newAction, setNewAction] = useState<ClockAction>("in");
  const [newAt, setNewAt] = useState(() => toLocalInput(Date.now()));

  const refresh = () => qc.invalidateQueries({ queryKey: clockEventsQuery.queryKey });

  const addMut = useMutation({
    mutationFn: async () => {
      const iso = fromLocalInput(newAt);
      if (!iso) throw new Error("Invalid time");
      return addFn({ data: { action: newAction, at: iso } });
    },
    onSuccess: () => {
      setAdding(false);
      toast.success("Time entry added");
      void refresh();
    },
    onError: () => toast.error("Could not add entry"),
  });

  const updateMut = useMutation({
    mutationFn: async (p: { id: string; action: ClockAction; at: string }) => {
      const iso = fromLocalInput(p.at);
      if (!iso) throw new Error("Invalid time");
      const kind = p.action === "in" ? "in" : p.action === "out" ? "out" : "break";
      const breakKind = kind === "break" ? (p.action.slice(6) as "bathroom" | "coffee" | "general") : null;
      return updateFn({ data: { id: p.id, kind, breakKind, at: iso } });
    },
    onSuccess: () => {
      toast.success("Time entry updated");
      void refresh();
    },
    onError: () => toast.error("Could not update entry"),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteFn({ data: { id } }),
    onSuccess: () => {
      toast.success("Time entry deleted");
      void refresh();
    },
    onError: () => toast.error("Could not delete entry"),
  });

  const sorted = [...events].filter((e): e is ClockEvent & { id: string } => Boolean(e.id)).sort((a, b) => b.at - a.at);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Workshop settings"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-background/75 p-4 backdrop-blur-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[520px] w-full max-w-[680px] flex-col overflow-hidden rounded-xl border border-border bg-card shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-3">
          <div>
            <div className="font-mono text-xs uppercase tracking-[0.25em] text-muted-foreground">Settings</div>
            <h2 className="font-mono text-lg font-bold">Time entries</h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => { setNewAt(toLocalInput(Date.now())); setAdding((v) => !v); }}
              className="flex h-9 items-center gap-1.5 rounded-md border border-border bg-[var(--tile-raised)] px-3 font-mono text-xs uppercase tracking-wider text-foreground hover:border-foreground/40 active:scale-95"
            >
              <Plus className="h-3.5 w-3.5" /> Add entry
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close settings"
              className="flex h-9 w-9 items-center justify-center rounded-md border border-border text-muted-foreground hover:text-foreground active:scale-95"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {adding && (
          <div className="flex flex-wrap items-center gap-2 border-b border-border bg-[var(--tile-raised)] px-5 py-3">
            <select
              aria-label="New entry type"
              value={newAction}
              onChange={(e) => setNewAction(e.target.value as ClockAction)}
              className="h-9 rounded-md border border-border bg-background px-2.5 font-mono text-xs text-foreground"
            >
              {ACTION_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            <input
              type="datetime-local"
              aria-label="New entry time"
              value={newAt}
              onChange={(e) => setNewAt(e.target.value)}
              className="h-9 flex-1 rounded-md border border-border bg-background px-2.5 font-mono text-xs text-foreground"
            />
            <button
              type="button"
              disabled={addMut.isPending}
              onClick={() => addMut.mutate()}
              className="h-9 rounded-md bg-[var(--status-in)] px-3 font-mono text-xs font-bold uppercase text-primary-foreground active:scale-95 disabled:opacity-50"
            >
              Save
            </button>
          </div>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto divide-y divide-border px-5">
          {sorted.length === 0 ? (
            <div className="py-10 text-center font-mono text-sm text-muted-foreground">
              No time entries recorded yet.
            </div>
          ) : (
            sorted.map((ev) => (
              <EntryRow
                key={ev.id}
                event={ev}
                busy={updateMut.isPending || deleteMut.isPending}
                onSave={(action, at) => updateMut.mutate({ id: ev.id, action, at })}
                onDelete={() => deleteMut.mutate(ev.id)}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function EntryRow({
  event,
  busy,
  onSave,
  onDelete,
}: {
  event: ClockEvent & { id: string };
  busy: boolean;
  onSave: (action: ClockAction, at: string) => void;
  onDelete: () => void;
}) {
  const initialAction = toAction(event);
  const initialAt = toLocalInput(event.at);
  const [action, setAction] = useState<ClockAction>(initialAction);
  const [at, setAt] = useState<string>(initialAt);
  const dirty = action !== initialAction || at !== initialAt;

  return (
    <div className="flex items-center gap-2.5 py-2.5">
      <select
        aria-label="Entry type"
        value={action}
        onChange={(e) => setAction(e.target.value as ClockAction)}
        className="h-9 w-[160px] shrink-0 rounded-md border border-border bg-background px-2 font-mono text-xs text-foreground"
      >
        {ACTION_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <input
        type="datetime-local"
        aria-label="Entry time"
        value={at}
        onChange={(e) => setAt(e.target.value)}
        className="h-9 min-w-0 flex-1 rounded-md border border-border bg-background px-2 font-mono text-xs text-foreground"
      />
      <button
        type="button"
        disabled={!dirty || busy}
        onClick={() => onSave(action, at)}
        aria-label="Save entry"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-[var(--status-in)] text-primary-foreground transition-opacity active:scale-95 disabled:opacity-25"
      >
        <Check className="h-4 w-4" />
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={onDelete}
        aria-label="Delete entry"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border text-muted-foreground hover:border-[var(--status-out)] hover:text-[var(--status-out)] active:scale-95 disabled:opacity-30"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}