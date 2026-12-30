# @hollowpoint/medusa-plugin-redirects

URL redirects & 404 tracking for [Medusa](https://medusajs.com) v2. Medusa has no redirects primitive — this plugin is the store of truth.

Authored by Billy Mahmood. Maintained by [Hollowpoint](https://hollowpoint.io). MIT licensed.

> Migrating from the legacy `@hollowpoint-io/medusa-plugin-redirects@0.1.0` package? Replace the package name with `@hollowpoint/medusa-plugin-redirects` in `package.json` and `medusa-config.ts`, then run `npx medusa db:migrate` to add the optional `not_found_path` table. Existing `redirect` rows are untouched.

## Install

```bash
npm install @hollowpoint/medusa-plugin-redirects
```

```ts
// medusa-config.ts
module.exports = defineConfig({
  plugins: [
    {
      resolve: "@hollowpoint/medusa-plugin-redirects",
      options: {
        // Optional. Used to collapse same-host absolute destinations
        // when detecting redirect chains/loops.
        primary_domain: "example.com",
      },
    },
  ],
})
```

Then run migrations:

```bash
npx medusa db:migrate
```

Built and tested against Medusa `>=2.17 <3`.

### Medusa Admin Vite Dedupe (npm 10+)

If your Medusa host uses npm 10+ and Admin plugin pages throw `No QueryClient set`, add `resolve.dedupe` under `admin.vite` in `medusa-config.ts` so Vite shares `@medusajs/dashboard`'s single React Query context:

```ts
admin: {
  vite: () => ({
    resolve: {
      dedupe: [
        "react",
        "react-dom",
        "react-router",
        "react-router-dom",
        "@tanstack/react-query",
        "@tanstack/query-core",
      ],
    },
  }),
},
```

## What you get

- **Admin page (`URL Redirects`)** — search, add, edit, disable, delete, bulk CSV import, and chain/loop health stats
- **Bulk upsert API** (`POST /admin/redirects/bulk`) — up to 5,000 rows per call, idempotent by `from_path`, validates status codes (`301`/`302`/`307`/`308`) and rejects unsafe URL schemes (`javascript:`, `data:`, protocol-relative `//`)
- **Edge-friendly Store API** (`GET /store/redirects`) — fetch the full active set (paginated, clamped to `1..50000`) or single-path lookup `?path=`
- **Optional 404 Not-Found Capture** — set `NOT_FOUND_INGEST_ENABLED=true` to record storefront 404 observations via `POST /store/not-found-events`, triage them via `/admin/redirects/not-found`, and automatically prune entries older than 30 days via a lock-guarded scheduled job
- **Shopify-style provenance** (`shopify` / `manual` / `import`) and pure CSV parser/exporter helpers (`parseRedirectCsv`, `exportRedirectCsv`, `analyzeRedirectGraph`)

## Storefront (Next.js middleware example)

Do **not** hit the database on every request. Cache the active redirect map in memory / at the edge and pass your Medusa publishable API key:

```ts
// Next.js middleware / edge cache
const res = await fetch(`${process.env.MEDUSA_BACKEND_URL}/store/redirects`, {
  headers: {
    "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY!,
  },
  next: { revalidate: 300 },
})
const { redirects } = await res.json()
// [{ from: "/old", to: "/new", status: 301 }, ...]
```

For single-path lookups with automatic trailing-slash and query permutations:

```ts
const res = await fetch(
  `${process.env.MEDUSA_BACKEND_URL}/store/redirects?path=${encodeURIComponent(pathname)}`,
  {
    headers: {
      "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY!,
    },
  }
)
const { redirect } = await res.json()
```

## Options & environment

| Setting | Type | Default | Notes |
|---|---|---|---|
| `primary_domain` (plugin option) | `string` | unset | Hostname whose absolute `to_path` URLs are collapsed when detecting redirect chains/loops |
| `NOT_FOUND_INGEST_ENABLED` (env) | `"true"` \| unset | unset (off) | Enables `POST /store/not-found-events` recording with advisory-lock rate limiting and 30-day retention pruning |

## API

| Method | Path | Notes |
|---|---|---|
| `GET` | `/admin/redirects` | `?q=&status=active\|inactive&limit=&offset=` (`limit` `1..500`) |
| `POST` | `/admin/redirects` | Upsert one by `from_path` (`301`/`302`/`307`/`308`) |
| `DELETE` | `/admin/redirects/:id` | Delete a redirect |
| `GET` | `/admin/redirects/stats` | Totals, homepage targets, chains, loops |
| `POST` | `/admin/redirects/bulk` | `{ redirects, source? }` (max `5000` per batch) |
| `GET` | `/admin/redirects/not-found` | `?state=open\|ignored\|resolved&limit=&offset=` |
| `POST` | `/admin/redirects/not-found/:id` | `{ state: "open" \| "ignored" \| "resolved" }` |
| `GET` | `/store/redirects` | Full active set (`limit` `1..50000`) or `?path=` |
| `POST` | `/store/not-found-events` | `{ path, referrer_hostname? }` (requires `NOT_FOUND_INGEST_ENABLED=true`) |

## Develop

```bash
npm install
npm test
npm run build
npm run dev
```

## Built & Maintained by Hollow Point

Built and maintained by **[Hollow Point](https://hollowpoint.io/?utm_source=github&utm_medium=readme&utm_campaign=medusa_plugins&utm_content=redirects)** — a UK ecommerce engineering consultancy and **[Official Medusa Expert](https://medusajs.com/experts/hollowpoint-io)**.

We extract and open-source these MIT Medusa.js v2 plugins from real Shopify-to-Medusa.js builds so engineering teams do not have to rebuild core commerce primitives from scratch.

**Need engineering help on a live Medusa.js store?**

- **Shopify-to-Medusa.js migrations:** full data migration (products, customers, order history, redirects, and content), custom Next.js storefronts, and Medusa Cloud deployment — [Ecommerce Migrations](https://hollowpoint.io/ecommerce-migration?utm_source=github&utm_medium=readme&utm_campaign=medusa_plugins&utm_content=redirects)
- **Custom MedusaJS plugins & integrations:** ERPs, fulfilment and WMS, custom payment gateways, B2B/wholesale workflows, and ongoing upgrade retainers — [MedusaJS Development](https://hollowpoint.io/medusa-development?utm_source=github&utm_medium=readme&utm_campaign=medusa_plugins&utm_content=redirects)
- **Browse all 11 MIT plugins & live Medusa Admin screenshots:** [hollowpoint.io/medusa-plugins](https://hollowpoint.io/medusa-plugins?utm_source=github&utm_medium=readme&utm_campaign=medusa_plugins&utm_content=redirects)

**Get in touch:** email [hi@hollowpoint.io](mailto:hi@hollowpoint.io) or book a scoping call at [hollowpoint.io/contact](https://hollowpoint.io/contact?utm_source=github&utm_medium=readme&utm_campaign=medusa_plugins&utm_content=redirects).

## License

MIT. See [LICENSE](./LICENSE).
