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


## Privacy signals

The browser tracker skips site analytics when Do Not Track or Global Privacy Control is enabled. The client reader-analytics helpers also skip chapter views, reader-journey events and share-count writes for those browsers. The Worker independently skips `/v1/view`, `/v1/reader-event` and `/v1/site-pageview` requests carrying `DNT: 1` or `Sec-GPC: 1`. These signals are a general privacy opt-out and do not replace the separate under-18 compliance work required before Section 9 of the DPDP Act commences.


## Reader journey analytics by content

The same reader-journey event pipeline now separates three content types: `comic` (Atma Rekha), `pdpkl` (Pal Do Pal Ke Lamhe), and `story` (novels and blog-style chapters). Events retain the chapter UUID plus bounded display metadata (series title, story ID/slug, chapter title/slug); no account name or raw IP is stored.

- Atma Rekha comic pages continue using the existing page-by-page tracker.
- PDPKL records page visits, completion, navigation exits, and focused/visible reading heartbeats.
- Novel chapters record scroll-depth milestones (5% increments), completion, exits, and focused/visible reading heartbeats.
- The admin endpoint accepts `contentType=comic|pdpkl|story`; the default remains `comic` for backward compatibility.
- Active reading time is based on one-second focused/visible ticks with a 15-second heartbeat. Elapsed session time is shown separately because it can include pauses.
- The admin Content Analytics tab reports aggregate sessions and pseudonymous readers, story/chapter ranking, average active and elapsed time, completion, and daily trends.

The tracker respects DNT and Global Privacy Control through the existing shared event endpoint. Story and PDPKL metrics begin only after the updated frontend and Worker are deployed; earlier sessions cannot be reconstructed.
