# One v1 Launch — Benchmark & Feature Comparison

## Runtime SSR Performance

Single process, 100 connections, 20s per route, same app, same data (10k cards, 1-5ms simulated DB delay)

| Route | One (req/s) | TanStack Start (req/s) | Ratio |
|-------|------------|----------------------|-------|
| Homepage | 5,105 | 2,026 | 2.5x |
| Search | 12,457 | 12,190 | 1.0x |
| Card Detail | 11,851 | 567 | 20.9x |
| Game Detail | 17,514 | 3,632 | 4.8x |
| Games List | 22,233 | 5,033 | 4.4x |
| Sellers | 20,576 | 848 | 24.3x |
| Set Detail | 19,639 | 2,327 | 8.4x |
| **Weighted Avg** | **13,366** | **4,773** | **2.8x** |

| Metric | One | TanStack Start | Ratio |
|--------|-----|---------------|-------|
| Avg Latency | 8.92ms | 60.78ms | 6.8x lower |
| p99 Latency | 55ms | 464ms | 8.4x lower |


## Build Time (1000 SSG Pages)

Clean build, DB delay disabled, avg of 3 runs

| | One | TanStack Start |
|--|-----|---------------|
| **Total Build** | **3.5s** | **5.7s** |
| Vite Bundle | 1.6s | 3.0s |
| SSG (1000 pages) | 0.95s | 2.7s |
| | **1.6x faster** | |

Notes:
- One uses Rolldown + 8 worker threads for parallel SSG
- TanStack has no built-in SSG; uses external prerender script


## Feature Comparison

| Feature | One | TanStack Start | Next.js | React Router v7 |
|---------|-----|---------------|---------|-----------------|
| **Routing** | | | | |
| File-based routing | Yes | Yes (codegen) | Yes | Manual `routes.ts` |
| Dynamic routes | `[param]` | `$param` | `[param]` | `:param` |
| Catch-all routes | `[...param]` | `$` splat | `[...param]` | `*` splat |
| Layouts | `_layout.tsx` | Parent routes | `layout.tsx` | `layout()` helper |
| Route groups | `(group)` | `(group)` | `(group)` | -- |
| Parallel routes / slots | `@slot` dirs | -- | `@slot` dirs | -- |
| Intercepting routes | `(.)` `(..)` `(...)` | -- | `(.)` `(..)` `(...)` | -- |
| Middleware | `_middleware.ts` | Request middleware | `middleware.ts` (root) | Unstable flag |
| **Rendering** | | | | |
| SSR | `+ssr` suffix | Default | Default | Default |
| SSG | `+ssg` suffix | Via Nitro prerender | `generateStaticParams` | `prerender` config |
| SPA mode | `+spa` suffix | `spa.enabled` | `output: 'export'` | `ssr: false` |
| Per-route render mode | File suffix (`+ssr`/`+ssg`/`+spa`) | Per-route `ssr` option | Per-page `dynamic` export | -- |
| Mixed rendering | SPA/SSR/SSG mixed per-layout/route | -- | -- | -- |
| Streaming SSR | Yes (default) | Yes (default) | Yes (default) | Yes |
| ISR | Via cache headers (default) | -- | `revalidate` export | -- |
| Partial Prerendering | -- | -- | Yes (Cache Components) | -- |
| React Server Components | -- | -- | Default model | Unstable |
| **Data** | | | | |
| Loaders | `export loader` | `createFileRoute().loader` | Async server components | `export loader` |
| Server functions | -- | `createServerFn` | `"use server"` actions | `export action` |
| Form component | -- | -- | `next/form` | `<Form>` (progressive) |
| Caching layer | `loaderCache` | `staleTime`/`gcTime` | Multi-layer cache | `shouldRevalidate` |
| Auto revalidation | -- | -- | After server actions | After actions |
| **Platform** | | | | |
| Web | Yes | Yes | Yes | Yes |
| iOS (React Native) | Yes | -- | -- | -- |
| Android (React Native) | Yes | -- | -- | -- |
| Platform-specific routes | `.ios` `.android` `.native` `.server` | -- | -- | -- |
| Native navigation (Stack/Tabs) | Yes | -- | -- | -- |
| **Type Safety** | | | | |
| Typed routes | Auto-generated, typed `<Link>` | Full codegen, typed `<Link>` | `typedRoutes` config | `typegen` CLI |
| Typed params | Yes | Yes (inferred from path) | Yes | Yes (generated) |
| Typed search params | -- | `validateSearch` (deep) | -- | -- |
| Typed `href()` | Yes | Yes | Yes | Yes |
| **Environment Guards** | | | | |
| Server/client boundaries | `server-only` `client-only` `.server` | Import protection | `server-only` `client-only` | `.server.ts` `.client.ts` |
| Platform boundaries | `.native` `.web` file variants | -- | -- | -- |
| **Build** | | | | |
| Bundler | Vite 8 + Rolldown | Vite 7 | Turbopack | Vite |
| React Compiler | Built-in, per-platform | -- | Config option | -- |
| Code splitting | Auto per-route | Auto (component/loader split) | Auto per-route | Auto per-route |
| Security scan (build) | Auto (secret leak detection) | -- | -- | -- |
| **Deploy** | | | | |
| Node.js | Hono (cluster optional) | Nitro | `next start` | Express / custom |
| Vercel | Build Output API v3 | Via Nitro | First-class | Community adapter |
| Cloudflare | Build output | Via Nitro | -- | Via adapter |
| Deploy targets | Vercel, Cloudflare, Node | 15+ via Nitro presets | Vercel, Node, Edge, static | Adapter-based |
| Static export | SSG mode | Nitro static preset | `output: 'export'` | `prerender` config |
| **DX** | | | | |
| Image optimization | `?imagedata` (Sharp) | -- | `next/image` | -- |
| Font optimization | -- | -- | `next/font` | -- |
| Devtools | Record, snapshot, SEO preview | Router devtools (visual) | MCP server | -- |
| Skew protection | Built-in (any host) | -- | Via Vercel only | -- |
| Progressive enhancement | -- | -- | Partial | `<Form>` works w/o JS |
| **Unique to framework** | | | | |
| Cross-platform (web + native) | Yes | -- | -- | -- |
| Per-file render modes | `+ssr`/`+ssg`/`+spa` suffix | -- | -- | -- |
| Mixed layout + page rendering | SPA/SSR/SSG mixed per-layout/route | -- | -- | -- |
| Intent-based prefetch | Mouse trajectory prediction | Hover/viewport preload | Hover prefetch | `prefetch="intent"` |
