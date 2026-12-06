<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

- Keep design A at the physical screen's native dimensions, using layout spacing rather than transforms or stretched content; B and C remain legacy design previews.
- Frost status feedback only in design A, using standard backdrop-filter; unmount feedback after its finite animation with a timeout fallback so the dashboard never stays blurred.
- Rize totals use a no-input public server function, a server-only fixed summary query, explicit aggregate projection, and a 5-minute cache; this prevents provider credentials and detailed activity from reaching public clients.
- Design A's own `clock_events` log is the sole source for displayed worked/break hours, charts, heatmap, and active status (editable via the 1.5s Clock in + Clock out hold Settings modal); ClickUp timer and background Rize calls still run on taps without influencing the dashboard.
- Account state has one root AuthProvider subscriber and revalidates remembered sign-in after transient failures, focus, or reconnect; never infer identity from stored tokens. The public /auth page reads and updates only the signed-in user's profile through RLS, keeping the kiosk and Rize totals public. Why: a temporary startup outage must not leave owner controls locked until another login.
- Design A clock buttons drive Rize's live session timer through public fixed-action server functions (in/out/break kinds only) and mirror Rize's current session every 15s; legacy designs stay local-only. Why: the kiosk has no sign-in and must match Rize when sessions change elsewhere.

- Spotify playback actions and projected player details are public fixed-schema server functions; OAuth connection/reconnection stays authenticated and owner-checked, and tokens remain server-only. Why: kiosk playback must work without a remembered login, without exposing credentials.
