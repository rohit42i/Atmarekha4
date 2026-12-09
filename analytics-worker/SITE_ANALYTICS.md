# Atma Rekha website analytics

## Data flow

1. `SiteAnalyticsTracker.jsx` observes the initial public page and SPA history changes.
2. It sends a page event to `POST /v1/site-pageview` on the analytics Worker.
3. The Worker validates the anonymous browser key and 30-minute session ID, filters common automated user agents, hashes the browser key with SHA-256, and stores the event in the existing R2 analytics bucket under `analytics/site-events/YYYY-MM-DD/`.
4. The admin-only `GET /v1/admin/site-analytics?days=1|7|30|90` endpoint verifies the Supabase admin session and aggregates R2 events.
5. `AdminWebsiteAnalytics.jsx` displays the response in the Website Analytics tab.

## Stored fields

- SHA-256 hash of the random browser identifier
- Temporary session UUID
- Pathname only, without query strings or fragments
- Referrer hostname only
- Country code from Cloudflare request metadata
- Coarse device and browser category
- Event timestamp

Raw IP addresses, account IDs, account names, full referrer URLs and query strings are not written to these event objects. The tracker excludes admin routes and does not send events when the browser reports Do Not Track or Global Privacy Control.

## Metric definitions

- **Pageviews:** accepted first-party browser page events.
- **Unique browsers:** distinct hashed browser identifiers in the selected period. This is an estimate of browsers, not verified people.
- **Sessions:** distinct browser plus session UUID combinations. A session UUID is reused until 30 minutes of inactivity.
- **Repeat visitors:** browsers with more than one session during the selected period.
- **Bounce rate:** percentage of tracked sessions with exactly one pageview.
- **Pages per session:** accepted pageviews divided by sessions.
- **Traffic sources:** pageview counts grouped by source inferred from the referrer hostname.
- **Top pages, countries, devices and browsers:** pageview counts grouped by the corresponding stored dimension.

These metrics are intentionally separate from Cloudflare zone edge analytics, which measures HTTP requests and IP-based visitor estimates, and from the existing chapter reader analytics. No historical website-wide browser pageviews can be backfilled before the tracker is deployed. Sophisticated bots that execute JavaScript may still appear in first-party counts; this is not a perfect human-verification system.

## Limits and operations

The admin aggregation scans at most 50,000 R2 event objects per request and returns `coverage_complete: false` if that safety limit is reached. Do not present partial totals as complete. First-party event ingestion uses the existing `ANALYTICS_BUCKET` binding and works without a Cloudflare API token. The separate Cloudflare edge comparison requires the optional `CLOUDFLARE_API_TOKEN` secret described below.

Run the isolated test with:

```sh
node scripts/test-site-analytics-worker.mjs
```

The production build workflow runs this test before the existing static regression checks. The existing main-branch workflow deploys the analytics Worker after changes are merged to `main`.

## Cloudflare edge analytics

The optional edge comparison uses Cloudflare's Zone Analytics GraphQL API. Configure the Worker secret `CLOUDFLARE_API_TOKEN` with only Zone > Analytics > Read permission, scoped to the Atma Rekha zone. The zone ID is a non-secret Wrangler variable. The API returns daily request totals and daily unique-IP estimates. The sum of daily unique IPs is not a deduplicated 30/90-day visitor total: the same IP can appear on multiple days. Cloudflare's edge metrics are not verified people and should remain separate from first-party unique browsers.


## Admin Cloudflare account workspace

The admin workspace exposes account overview, Account Analytics SQL, Audit Logs, Worker inventory, Logs Explorer dataset inventory, Observability issue summaries, Intel domain lookups, Radar annotations, and saved custom Analytics Engine queries. These requests go through the existing analytics Worker at `/v1/admin/cloudflare`, which verifies the caller's Supabase admin session before forwarding requests. The Cloudflare API token is never sent to the browser.

Configure the Worker secret `CLOUDFLARE_API_TOKEN` with the minimum read permissions required by the views you enable, scoped to the Atma Rekha account where possible:
- Account settings / account details read for Account Overview.
- Account Analytics read for Analytics Engine SQL.
- Audit Logs read for Audit Logs.
- Workers Scripts read for Worker inventory.
- Logs read for Logs Explorer.
- Observability read for issue summaries.
- Intel read for domain intelligence.
- User Details read for Radar endpoints.

The current custom dashboard feature stores named, read-only SQL queries in a dedicated Supabase table protected by admin-only row-level security. It does not create Cloudflare Dashboard product objects. Logs and Observability are read-only in this implementation; the API does not expose mutation controls for those views. Account-level pages return the Cloudflare API's permission error instead of showing fabricated data when a scope is missing.

Set `CLOUDFLARE_ACCOUNT_ID` in `analytics-worker/wrangler.jsonc` (non-secret). Keep `CLOUDFLARE_API_TOKEN` as a Worker secret only. Never add the token to Vite environment variables, source code, or client-side storage.
