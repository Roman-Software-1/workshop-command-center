# Spotify

- [x] Unlock existing Spotify controls for anyone with the link; connection setup remains owner-only. Verified signed-out playback changes and restoration, pop-up controls, and 21 Spotify tests.
- [x] Add Google/Lovable sign-in and private saved profiles; verified saving, reloading, and sign-out with a temporary signed-in user, plus 1024x600 dashboard fit and mobile sign-in.

- [x] Official Spotify embed on screen A (sample playlist until user sends theirs).
- [x] Rolling chart: line or bar view over the last 7 or 14 days, with editable week/month goals
- [x] Week/month progress tiles beside hours worked
- [x] Vertical daylight bar in month block
- [x] Daylight bar as full-height right strip
- [x] Real daylight for Oakland County, MI (America/Detroit)
- [x] Red-to-green heatmap colors

# Data connections

- [x] Keep Rize minute checks active when the screen is marked hidden, and check immediately on focus/reconnect.
- [x] Connect the owner's Rize account securely and verify account access.
- [x] Replace design A sample totals and charts with public Rize aggregates, keeping detailed activity private; verified live reads, status controls, and the 1024x600 fit.
- [x] Decouple design A dashboard display and status from Rize so it runs purely on internal `clock_events` while keeping ClickUp task timer active.
- [x] Add 3-second dual-hold (Clock in + Clock out) clockwise progress indicator opening Settings with a time entry editor.
