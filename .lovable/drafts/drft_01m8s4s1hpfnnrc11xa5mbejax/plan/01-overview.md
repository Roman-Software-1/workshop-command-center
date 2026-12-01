# Switchable weekly chart and editable goals

## What changes
- **Corner toggle:** a small icon button in the top-right of the "Last 7 days" panel switches between the current line chart and a new bar chart. The choice is remembered on this screen.
- **Bar chart:** one bar per day for the last 7 days. Each bar shows its hours as a number inside the bar (above it when the bar is too short). A dashed line marks the daily goal; bars that reach it turn bright green, bars below it stay a dimmer green.
- **Editable goals:** tapping the Week or Month tile opens a small frosted pop-up with big − / + buttons (half-hour steps) to set that goal.
  - Daily goal = weekly goal ÷ 5 workdays (Mon–Fri).
  - Monthly goal = daily goal × the number of weekdays in the current month, so it varies month to month (e.g. 40h/week → 168h in a 21-weekday month).
  - Changing the monthly goal works in reverse: daily = monthly ÷ weekdays this month, weekly = daily × 5.
- Goals are saved so they survive reloads and show the same on every device. No sign-in needed, like the clock buttons.
- Everything stays at exactly 1024×600.

## Sketch
```text
+---------------------------------------------- [~|▮] -+
| LAST 7 DAYS · HOURS               29.4h / 40h goal    |
|                                                       |
|  - - - - - - - - - - - - - - - - - - - - - 8h goal -  |
|   ▓▓▓        ▓▓▓                                      |
|   ▓8.6       ▓9.1                             ▓▓▓     |
|   ▓▓▓  ▒▒▒   ▓▓▓  ▒▒▒                   ▒▒▒   ▓5.2    |
|   ▓▓▓  ▒6.2  ▓▓▓  ▒5.2        ▒3.5      ▒▒▒   ▓▓▓     |
|   ▓▓▓  ▒▒▒   ▓▓▓  ▒▒▒   0     ▒▒▒       ▒▒▒   ▓▓▓     |
|   Wed  Thu   Fri  Sat   Sun   Mon       Tue   Today   |
+-------------------------------------------------------+
 ▓ = met daily goal   ▒ = under goal

Goal pop-up (tap the WEEK tile):
        +---------------------------+
        |  WEEKLY GOAL              |
        |   [ − ]   40.0h   [ + ]   |
        |  = 8h a day · 168h in Dec  |
        |      [Cancel]  [Save]     |
        +---------------------------+
```

## Technical details
- New single-row `panel_goals` table (`weekly_hours`), read by a public GET server function and written by a public POST server function that accepts only a bounded number (e.g. 1–100h). Monthly and daily goals are derived from it, never stored separately, so they can't disagree.
- `VariantA.tsx`: `ChartToggle` button, `WeekBars` SVG component beside `WeekChart`, `GoalDialog` reusing the frosted pop-up styling; ProgressTile becomes a button. Chart mode kept in localStorage (per-screen display preference).
- Replace hardcoded `WEEK_GOAL`, `WEEK_TARGET_H`, `MONTH_TARGET_H` in design A with the saved goal; the heatmap's color scale is unchanged.
- Tests for the week↔month↔day goal conversion and the input bounds.
