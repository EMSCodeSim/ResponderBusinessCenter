# Responder Business Center — Phase 1

Privacy-conscious visitor tracking for EMSCodeSim, FireOpsSim and Responder Roadmap. This is a **pilot** implementation, not yet deployed live.

## Setup

1. Create a **separate Neon Postgres** database. Execute `sql/schema.sql` in Neon SQL Editor.
2. Connect this repository to Netlify with the Next.js preset, Node 20+, and build command `npm run build`.
3. Set `DATABASE_URL` (Neon pooled connection URL), `DASHBOARD_USER`, and a strong, unique `DASHBOARD_PASSWORD` as **server-only** Netlify environment variables. Never place them in code or NEXT_PUBLIC variables.
4. Deploy over HTTPS. Open `https://YOUR-DASHBOARD-DOMAIN/api/stats` to enter HTTP Basic Auth credentials, then open the site root. Unauthenticated users cannot access analytics.
5. Install this **once** in EMSCodeSim's shared layout (not this repo) after deployment:

```html
<script defer src="https://YOUR-DASHBOARD-DOMAIN/tracker.js" data-rbc-site="emscodesim" data-rbc-endpoint="https://YOUR-DASHBOARD-DOMAIN/api/collect"></script>
```

6. Verify that `api/collect` returns 204, dashboard stats appear, and privacy controls work. Compare against GA4 for seven days. Expand only afterward by changing `data-rbc-site` to `fireopssim` or `responderroadmap` in the corresponding websites' shared layouts.

## Phase 1 capabilities

- Last 24 hours / 7 days / 30 days: page views, estimated visitors, sessions, app-download clicks and Roadmap referral clicks
- Per-website totals, top pages, basic referrer host/source report and UTC trend
- Script respects Do Not Track and Global Privacy Control and does not send raw IP, user agent, email, full referrer URL, or URL query parameters
- Separate Neon schema, private API and dashboard; mobile-friendly display

## Security and limitations

The `/api/collect` endpoint is necessarily public. Origin/CORS allowlists do not authenticate events and **do not stop spoofed requests or bots**. Add Netlify edge rate limiting / abuse controls before general rollout. The API accepts no patient data or training records; never send those in custom events.

Credentials use HTTP Basic Auth; use **HTTPS only** and preferably protect the entire app with a second hosting/identity access layer. Browser credentials may persist for the session. The dashboard itself offers a sign-in link through `/api/stats`.

Visitor IDs rotate by day and are stored in sessionStorage. These are *approximate daily browser identifiers*, not exact unique people; new tabs, browser settings, ad blockers and JavaScript restrictions can affect totals. Single-page application navigation changes require explicit page-view instrumentation in a later phase. Do not load the tracker more than once. Tracking may require consent or a privacy notice depending on applicable law; load the script only after consent when required.

Use a raw event retention policy (suggested 90 days). Do not treat direct/unknown referrals as confirmed direct traffic. No app store installs or purchases are measured: download clicks and referrals only.

## Local checks

```bash
npm install
npm run typecheck
npm run build
```

## Acceptance checklist

- [ ] Database created and schema applied
- [ ] Netlify preview deployed with HTTPS and secrets
- [ ] Dashboard and stats API reject anonymous access
- [ ] Tracking script installed once on EMSCodeSim
- [ ] Page views, download clicks and referral clicks verified
- [ ] 24h / 7d / 30d filters, mobile appearance and privacy checks verified
- [ ] Seven-day comparison with GA4
- [ ] Edge rate limits, event retention and privacy notice reviewed before wider rollout

## Growth Brief
Use **Growth Brief** to pick a public resource and channel, copy a campaign link, and compare traffic and link clicks across the three sites. The 24-hour, 7-day and 30-day controls apply to the campaign and site summaries. The fixed resource and channel labels are accepted for their matching source site only. The browser stores the latest tag in the current tab, so this is not cross-site or person-level attribution. Existing campaigns are not backfilled. A destination must load the current Business Center tracker for the campaign to appear here. Links also carry standard UTM parameters for any analytics already configured at the destination.

File / store clicks combine file-download link clicks and app store link clicks. Roadmap clicks are tracked outbound links from the training sites. Neither metric confirms installs, registrations, completed training, or actual downloads. No new database permissions or migration are required. Keep private marketing plans and social connections behind a login; the public pilot view shows only aggregated performance and links to public resources.
