# Changelog

## 0.2.0

- Published under the `@hollowpoint` npm scope (`@hollowpoint/medusa-plugin-redirects`).
- **Bug fix:** Admin CSV import now posts to `/admin/redirects/bulk` (previously targeted a non-existent `/admin/import/redirects` path).
- **New feature:** Opt-in storefront 404 observation capture (`POST /store/not-found-events`), Admin triage API (`/admin/redirects/not-found`), and lock-guarded 30-day retention pruning job (`not-found-retention`).
- **New utilities:** Strict Shopify & native CSV parser (`parseRedirectCsv`), formula-safe CSV exporter (`exportRedirectCsv`), and redirect graph loop/chain analyzer (`analyzeRedirectGraph`).
- **Hardening:** Clamp `limit`/`offset` across store & admin endpoints, support `301`/`302`/`307`/`308` status codes, validate redirect paths and reject `javascript:`/`data:`/protocol-relative/reserved targets, and remove example copy specific to vertical stores.
- Add `medusa-plugin-integration` directory discovery keyword, exclude test files from tarballs, trim test/CLI peers, and add GitHub Actions OIDC release workflow.

## 0.1.0

Initial public release (under legacy `@hollowpoint-io` scope).
