# Shorter hold to open Settings

Holding Clock in and Clock out together opens Settings after 1.5 seconds instead of 3.

## Technical details
- `src/components/panel/VariantA.tsx`: change `SETTINGS_HOLD_MS` from 3000 to 1500. The progress ring already uses this value, so it fills faster automatically.
- Update the AGENTS.md rule that mentions the 3s hold to say 1.5s.
