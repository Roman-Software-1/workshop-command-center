# Press-and-hold to fix a Clock in / Clock out time

## What you'll get
- Press and hold **Clock in** alone for about 1 second: a small ring fills, then a big time picker opens for today's latest clock-in.
- Press and hold **Clock out** alone the same way: picker opens for today's latest clock-out. If you forgot to clock out (still clocked in), it opens "Set clock-out time" and adds the missing clock-out.
- A quick tap still clocks in/out as today. Holding both together for 3 seconds still opens Settings (the single hold cancels when the second finger lands).
- If there's no clock-in today yet, holding Clock in offers to add one at a chosen time.

## Touch-friendly time picker
```text
┌──────── Edit clock-in time ────────┐
│        [ ▲ ]     [ ▲ ]    [AM/PM]  │
│          8   :   42         AM     │
│        [ ▼ ]     [ ▼ ]             │
│  [-15m] [-5m] [Now] [+5m] [+15m]   │
│        [ Cancel ]   [ Save ]       │
└────────────────────────────────────┘
```
- Large up/down buttons for hour and minute; holding an arrow repeats. Nudge chips and "Now". No keyboard.
- Frosted background like the Spotify pop-up; tap outside or Cancel to close.
- Save is blocked with a short message if the time is in the future or clock-out would be before clock-in.

## Technical details
- `VariantA.tsx`: extend existing `inPtrs`/`outPtrs` tracking with a per-button 800ms hold timer; fire only when exactly one button is held, swallow the click after a completed hold, cancel on release or when dual-hold starts.
- New `TimeEditSheet.tsx`; reuse the clock-event add/update server functions Settings already uses.
- Helper in `clock-log.ts` to find today's latest in/out event and validate ordering; tests in `src/test/clock-log.test.ts`.
- Edits change only the screen's own log, not ClickUp or Rize.
