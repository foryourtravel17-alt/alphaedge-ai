# AlphaEdge AI

Mobile-first static client dashboard and local admin console built with plain HTML, CSS and JavaScript.

## Files
- `data/clients.json`: demo client records
- `index.html` + `app.js`: client dashboard
- `admin.html`: local admin console
- `style.css`: responsive dark trading-terminal UI
- `vercel.json`: clean route rewrites

## Local run
Run `python -m http.server 8000` from the project root. Open `/d?id=CL-4482&t=sneha-4482-ae7p` for the sample active client and `/admin` for the admin console.

## Deploy
Import this repository into Vercel with framework preset Other, no build command, and the project root as output directory.

## Data workflow
Both dashboards request `/data/clients.json` first using `cache: no-store`; localStorage is only an offline fallback. Admin edits are local to the browser. Export the JSON, replace `data/clients.json` in GitHub, then redeploy to publish changes.

## Demo-only limitations
Seed records and the admin password are demo data. The static admin password is visible in browser source and is not secure authentication. No payment processing, broker integration, order execution, fund custody, withdrawal workflow, or server-side database is included. Dashboard chart/tick activity is illustrative and not verified trading performance. Never publish real client personal data or credentials in this public repository.