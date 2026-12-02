# Security policy

## Supported versions

Only the latest commit on `main`, and the deployment built from it, receive security fixes.

## Reporting a vulnerability

Please do not open a public issue for a security problem. Report it privately through GitHub: open the repository's **Security** tab and choose **Report a vulnerability**. Include what you found, how to reproduce it, and what an attacker could do with it. You can expect a first answer within a week.

## What is in scope

- The MCP server (`api/mcp.ts`, `src/mcp/`): anything that lets a request read files, run code, exhaust the function beyond its stated limits, leak one caller's data to another, or get the server to log birth data.
- The web interface (`src/ui/`): script injection through imported `.jhd` or `.json` files, saved kundalis or place names, and anything that sends data a visitor enters off their device.
- The build and deployment configuration (`vercel.json`, `tools/`, `.github/`).

Wrong astrological results are bugs, not vulnerabilities; please open an ordinary issue for them.

## How the project is built to be safe

- The website runs entirely in the browser. Kundalis are kept in the browser's `localStorage`, and nothing a visitor enters is sent anywhere. The deployment sends a strict Content-Security-Policy (`vercel.json`) that allows scripts, styles, fonts and requests from the site's own origin only.
- The MCP server is stateless and read-only: no sessions, no database, no authentication, no stored data and no outbound requests. Every tool input is validated with a schema and bounded (64 KB request body, at most 300 input elements, 1 to 7 days of panchanga, at most 300 dasha periods, results rejected above 60,000 characters). Arguments and results are never logged; an unexpected error logs the tool name and the error message only.
- Imported kundali files are checked field by field (`chartFromJson` in `src/ui/store.tsx`) before they enter the application state.
- Dependencies are pinned to exact versions, Dependabot proposes updates after a seven-day cooldown, and CI runs `npm audit` on the production dependencies.

## Operating a public deployment

The MCP endpoint is open to anyone who knows its address. If you deploy your own, add a rate limit in front of it (on Vercel, a WAF rate-limiting rule on `/mcp` and `/api/mcp`), and keep the function's `maxDuration` (30 seconds in `vercel.json`) as low as your tools allow.
