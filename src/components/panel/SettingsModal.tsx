import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronRight, Plus, X } from "lucide-react";
import { toast } from "sonner";
import type { ClockEvent } from "@/lib/clock-log";
import { addClockEvent, deleteClockEvent, updateClockEvent } from "@/lib/clock-log.functions";
import { clockEventsQuery } from "@/lib/clock-log.queries";
import type { ClockAction } from "@/lib/rize-session";
import { TimeEntryEditor } from "./TimeEntryEditor";

const ACTION_LABEL: Record<ClockAction, string> = {
  in: "Clock in",
  "break:general": "Break · General",
  "break:coffee": "Break · Coffee",
  "break:bathroom": "Break · Bathroom",
  out: "Clock out",
};

function toAction(ev: ClockEvent): ClockAction {
  if (ev.kind === "break") return `break:${ev.breakKind ?? "general"}`;
  return ev.kind;
}

function dotColor(ev: ClockEvent): string {
  if (ev.kind === "in") return "bg-[var(--status-in)]";
  if (ev.kind === "break") return "bg-[var(--status-break)]";
  return "bg-[var(--status-out)]";
}

export function SettingsModal({ events, onClose }: { events: ClockEvent[]; onClose: () => void }) {
  const qc = useQueryClient();
  const addFn = useServerFn(addClockEvent);
  const updateFn = useServerFn(updateClockEvent);
  const deleteFn = useServerFn(deleteClockEvent);

  const [editing, setEditing] = useState<{ id?: string; action: ClockAction; atMs: number } | null>(null);

  const refresh = () => qc.invalidateQueries({ queryKey: clockEventsQuery.queryKey });

  const addMut = useMutation({
    mutationFn: (p: { action: ClockAction; at: string }) => addFn({ data: p }),
    onSuccess: () => {
      setEditing(null);
      toast.success("Time entry added");
      void refresh();
    },
    onError: () => toast.error("Could not add entry"),
  });

  const updateMut = useMutation({
    mutationFn: async (p: { id: string; action: ClockAction; at: string }) => {
      const kind = p.action === "in" ? "in" : p.action === "out" ? "out" : "break";
      const breakKind = kind === "break" ? (p.action.slice(6) as "bathroom" | "coffee" | "general") : null;
      return updateFn({ data: { id: p.id, kind, breakKind, at: p.at } });
    },
    onSuccess: () => {
      setEditing(null);
      toast.success("Time entry updated");
      void refresh();
    },
    onError: () => toast.error("Could not update entry"),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteFn({ data: { id } }),
    onSuccess: () => {
      setEditing(null);
      toast.success("Time entry deleted");
      void refresh();
    },
    onError: () => toast.error("Could not delete entry"),
  });

  const sorted = [...events].filter((e): e is ClockEvent & { id: string } => Boolean(e.id)).sort((a, b) => b.at - a.at);
  const busy = addMut.isPending || updateMut.isPending || deleteMut.isPending;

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
              onClick={() => setEditing({ action: "in", atMs: Date.now() })}
              className="flex h-11 items-center gap-1.5 rounded-lg border border-border bg-[var(--tile-raised)] px-4 font-mono text-xs font-bold uppercase tracking-wider text-foreground hover:border-foreground/40 active:scale-95"
            >
              <Plus className="h-4 w-4" /> Add entry
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close settings"
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-border text-muted-foreground hover:text-foreground active:scale-95"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto divide-y divide-border px-4">
          {sorted.length === 0 ? (
            <div className="py-10 text-center font-mono text-sm text-muted-foreground">
              No time entries recorded yet.
            </div>
          ) : (
            sorted.map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={() => setEditing({ id: ev.id, action: toAction(ev), atMs: ev.at })}
                className="flex min-h-[60px] w-full items-center gap-3 px-2 py-3 text-left transition-colors hover:bg-[var(--tile-raised)]/60 active:bg-[var(--tile-raised)]"
              >
                <span className={`h-3 w-3 shrink-0 rounded-full ${dotColor(ev)}`} />
                <span className="min-w-0 flex-1 font-mono text-sm font-semibold text-foreground">
                  {ACTION_LABEL[toAction(ev)]}
                </span>
                <span className="font-mono text-sm text-muted-foreground">
                  {new Date(ev.at).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}
                </span>
                <span className="w-[86px] text-right font-mono text-sm font-bold tabular-nums text-foreground">
                  {new Date(ev.at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
              </button>
            ))
          )}
        </div>
      </div>

      {editing && (
        <TimeEntryEditor
          initial={editing}
          busy={busy}
          onClose={() => setEditing(null)}
          onSave={(action, at) =>
            editing.id
              ? updateMut.mutate({ id: editing.id, action, at })
              : addMut.mutate({ action, at })
          }
          {...(editing.id ? { onDelete: () => deleteMut.mutate(editing.id!) } : {})}
        />
      )}
    </div>
  );
}