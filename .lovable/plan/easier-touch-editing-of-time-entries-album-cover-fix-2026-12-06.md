# Easier touch editing of time entries + album cover fix

## 1. Tap-to-edit time entries (Settings → Time entries)
Today each row is a tiny type dropdown plus the browser's date/time box, which is nearly impossible to use with a finger on the 1024x600 screen.

New behaviour:
- Each entry becomes a large, readable row (type with color dot, date, time). Tapping anywhere on it opens a big centered editor over the frosted list.
- The editor shows:
  - Type as large chips: Clock in · Break (Bathroom / Coffee / General) · Clock out.
  - Date, hour, minute and AM/PM as iPhone-style reels: drag a finger up or down to spin each one, with a gentle flick and snap to the nearest value. The selected value sits in a highlighted center band, with neighbours faded above and below.
  - Each reel also has big ▲ ▼ arrows (hold to repeat) for single-step changes.
  - "Today" / "Yesterday" shortcuts for the date reel.
  - Buttons: Save, Cancel, and Delete (Delete asks to confirm with a second tap).
- "Add entry" opens the same editor prefilled with now.
- All buttons at least 56px tall; no keyboard or native pickers needed.

```text
+------------------------------------------------+
|  [Clock in] [Break ▾] [Clock out]               |
|                                                 |
|      ▲            ▲      ▲      ▲              |
|   Fri, Dec 4      07     46                    |
| [ Sat, Dec 5 ]  [ 08 ] : [47]  [AM]            |
|   Sun, Dec 6      09     48     PM             |
|      ▼            ▼      ▼      ▼              |
|                  [Today] [Yesterday]           |
|                                                 |
|  [Delete]              [Cancel]   [ Save ]      |
+------------------------------------------------+
```

## 2. Album cover not changing after skip
Cause to confirm first: after a skip the screen re-asks Spotify after 0.4s, before Spotify has switched songs, and the server then keeps that stale answer for 3s. Step one is reproducing it in the music pop-up and reading the returned song data before and after a skip.
Fix: after skip/previous, re-check the song a few times over ~2s until the song changes, and don't keep the pre-skip answer in the server's short memory. The small bar and the pop-up both update the cover, title and artist.

## Technical details
- New `src/components/panel/TimeEntryEditor.tsx`; `SettingsModal.tsx` EntryRow becomes a button opening it; reuse `useRepeat` from TimeEditSheet (export it) and the existing add/update/delete server functions. Local-time math in America/Detroit via existing toLocalInput helpers.
- Reel: new `WheelPicker` built on pointer events (drag offset → value, momentum on release, snap via CSS transform), arrows call the same step function; touch-action: none on the reel so the list doesn't scroll. Date reel spans the clock log's history window up to today.
- `spotify.server.ts`: clear `cache` after `control()` completes (not only before); `SpotifyWidget`/`SpotifyModal`: after next/previous, refetch at ~0.6s, 1.2s, 2s or until title changes; key the `<img>` by art URL.
- Verify in the browser at 1024x600: edit an entry's date and time by taps only and confirm dashboard totals update; skip a song and confirm cover changes.
