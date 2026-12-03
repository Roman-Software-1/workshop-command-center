# Screen keeps its own work clock

## What changes for you
- Tapping Clock in, Break, Back to work or Clock out is recorded by the screen itself, instantly, and saved so it survives a refresh, a Pi reboot or a dropped connection.
- Hours worked (today, the week chart, the month heatmap and goals) ticks up every second from the screen's own record, with no waiting on Rize.
- The screen never shows less than Rize: for each day it shows whichever is larger, its own total or Rize's tracked total. Time you tracked on your computer outside the screen still counts.
- Rize and ClickUp are still started and stopped on every tap, but in the background. If Rize is slow or fails, the screen keeps the correct time and retries; a small "Rize not synced" note appears until it catches up.
- Break time today also comes from the screen's own record (whichever is larger again).
- Rize totals are checked every 5 minutes instead of every minute, since they only top up the screen's figures.

## What stays the same
- Layout, break picker and break timer, goals, Spotify, lights.
- If you start or stop a session directly in Rize, the screen still follows it within about 15 seconds.

## Build order
1. Save each tap as a timestamped entry (status, break kind, time) in the app's own data.
2. Work out daily worked and break time from those entries by Detroit calendar day, including a running session and sessions that cross midnight.
3. Show the larger of the screen's figure and Rize's for each day, ticking live every second.
4. Taps update the screen first, then sync Rize/ClickUp in the background with retry and the "not synced" note.
5. Reduce Rize total checks to every 5 minutes.
6. Tests for the daily math and the "never less than Rize" rule; check on screen at 1024×600.

## Technical details
- New table `clock_events (id, kind in|break|out, break_kind, at timestamptz, source panel|rize)`; public read, inserts only through fixed-action server functions (keeps the no-sign-in kiosk rule). Changes mirrored from Rize are also logged with source=rize so the record stays complete.
- Pure helper `localWorkTotals(events, now, tz)` returns per-date work/break seconds; merged with Rize metrics via per-date max.
- `usePanel` updates from the local event first, then calls the existing Rize/ClickUp action; failures queue a retry instead of reverting the screen.
- AGENTS.md: the screen's clock log is the primary source for hours; Rize totals act as a floor; nothing is fabricated when both are unavailable.
