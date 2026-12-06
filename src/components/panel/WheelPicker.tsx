import { useRef, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useRepeat } from "./TimeEditSheet";

export type WheelItem<T = string> = { value: T; label: string };

const ROW_H = 44;

function clampOrWrap(next: number, len: number, wrap: boolean): number {
  if (len <= 0) return 0;
  if (wrap) return ((next % len) + len) % len;
  return Math.max(0, Math.min(len - 1, next));
}

export function WheelPicker<T>({
  items,
  index,
  onChange,
  wrap = false,
  ariaLabel,
  widthClass = "w-24",
}: {
  items: WheelItem<T>[];
  index: number;
  onChange: (nextIndex: number) => void;
  wrap?: boolean;
  ariaLabel: string;
  widthClass?: string;
}) {
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef<{ startY: number; lastY: number; lastT: number; vy: number } | null>(null);

  const step = (delta: number) => {
    const next = clampOrWrap(index + delta, items.length, wrap);
    if (next !== index) onChange(next);
  };

  const upRepeat = useRepeat(() => step(-1));
  const downRepeat = useRepeat(() => step(1));

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const now = performance.now();
    dragRef.current = { startY: e.clientY, lastY: e.clientY, lastT: now, vy: 0 };
    setDragging(true);
    setDragY(0);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d) return;
    const now = performance.now();
    const dt = Math.max(1, now - d.lastT);
    d.vy = (e.clientY - d.lastY) / dt;
    d.lastY = e.clientY;
    d.lastT = now;
    setDragY(e.clientY - d.startY);
  };

  const finishDrag = () => {
    const d = dragRef.current;
    if (!d) return;
    const total = d.lastY - d.startY + d.vy * 140;
    const delta = -Math.round(total / ROW_H);
    dragRef.current = null;
    setDragging(false);
    setDragY(0);
    if (delta !== 0) step(delta);
  };

  const offsets = [-2, -1, 0, 1, 2];

  return (
    <div className={`flex flex-col items-center gap-1.5 ${widthClass}`}>
      <button
        type="button"
        aria-label={`Previous ${ariaLabel}`}
        {...upRepeat}
        className="flex h-12 w-full items-center justify-center rounded-lg border border-border bg-[var(--tile-raised)] text-foreground active:scale-95"
      >
        <ChevronUp className="h-6 w-6" />
      </button>

      <div
        role="spinbutton"
        aria-label={ariaLabel}
        aria-valuenow={index}
        aria-valuetext={items[index]?.label ?? ""}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        style={{ touchAction: "none" }}
        className="relative h-[132px] w-full cursor-ns-resize select-none overflow-hidden rounded-lg border border-border bg-background"
      >
        <div className="pointer-events-none absolute inset-x-0 top-[44px] h-[44px] border-y border-primary/40 bg-[var(--tile-raised)]/80" />
        <div
          className={dragging ? "" : "transition-transform duration-150 ease-out"}
          style={{ transform: `translateY(${dragY - ROW_H}px)` }}
        >
          {offsets.map((off) => {
            const raw = index + off;
            const valid = wrap || (raw >= 0 && raw < items.length);
            const item = valid ? items[clampOrWrap(raw, items.length, wrap)] : null;
            const active = off === 0;
            return (
              <div
                key={off}
                style={{ height: ROW_H, transform: `translateY(${(off - 1) * 0}px)` }}
                className={`flex items-center justify-center font-mono tabular-nums ${
                  active ? "text-xl font-bold text-foreground" : "text-base text-muted-foreground/55"
                }`}
              >
                {item?.label ?? ""}
              </div>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        aria-label={`Next ${ariaLabel}`}
        {...downRepeat}
        className="flex h-12 w-full items-center justify-center rounded-lg border border-border bg-[var(--tile-raised)] text-foreground active:scale-95"
      >
        <ChevronDown className="h-6 w-6" />
      </button>
    </div>
  );
}