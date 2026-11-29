# Seconds on the "Hours worked" number (design A)

## What you'll see
The big number on the top left gets seconds, shown smaller and dimmer so hours and minutes stay the main read from across the shop.

```text
Now:                         With seconds:
+---------------------+      +-----------------------------+
| HOURS WORKED · RIZE |      |     HOURS WORKED · RIZE     |
|                     |      |                             |
|      4h 20m         |      |      4h 20m 37s             |
|                     |      |      ^^^^^^ ^^^             |
|   Break 0h 35m      |      |      big    smaller, gray   |
+---------------------+      |                             |
                             |      Break 0h 35m           |
                             +-----------------------------+
```

- While you're clocked in, the seconds tick up every second, so the number visibly moves.
- On break or clocked out, it stops ticking and holds its value.
- Every minute it re-syncs with Rize's real total, so it never drifts away from your Tracked page.
- If Rize is offline it still shows "—", never a made-up number.
- Break, focus and meeting numbers stay as they are (minutes only).

## Technical details
- Add `fmtHMS(seconds)` returning parts `{ h, m, s }`; render `4h 20m` at text-6xl and `37s` at ~text-3xl muted.
- Base = `metrics.today.hoursWorkedMin * 60` plus seconds elapsed since the last Rize fetch (`dataUpdatedAt`), only while `p.status === "in"`; reuse `p.nowMs` tick.
- Width: fixed-width mono digits so the layout doesn't jitter; confirm still fits 1024x600.
- Test: elapsed seconds add only while clocked in; resets to Rize value on refresh.
