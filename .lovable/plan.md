# Clock in tracks "Workshop/ General"

## What changes
- **Clock in** starts the Rize timer on your task **Workshop/ General**, so the time shows up under that task.
- **Break** stops that timer and starts a break timer, as it does now. **Back to work** starts "Workshop/ General" again.
- **Clock out** stops the timer, as it does now.
- The screen looks the same.

## About the ID you gave
`1dfq9k6571j` is the task's ClickUp ID (Workshop Renovation under Pilpod). Rize uses its own number for the same task. Your Rize account lists "Workshop/ General" as task **4947606**, and that is the one the button will use. If Rize keeps it synced from ClickUp, the time reaches it from there.

## Check
Tap Clock in, confirm Rize shows the timer running on "Workshop/ General", then take a break and clock out. Delete the short test entries afterwards.

## Technical details
- `rize-session.ts`: `sessionFor("in")` adds `taskIds: ["4947606"]` (a fixed server constant, never set by the caller). Update the test.
- `rize-session.server.ts`: pass `$taskIds:[ID!]` into `startSessionTimer`. Check the exact input field name in Rize's schema first.
- The public server function still accepts only the fixed in/out/break actions.
