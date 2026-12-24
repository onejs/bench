# bench

Server rendering benchmark of [One](https://onestack.dev), [TanStack Start](https://tanstack.com/start) and [Next.js](https://nextjs.org): the same shop, with the same data and pages, on one machine.

The apps come from [Platformatic's benchmark](https://blog.platformatic.dev/react-ssr-framework-benchmark-tanstack-start-react-router-nextjs). This repository adds the One version.

## Application

Each framework implements the same e-commerce trading card marketplace with:

- 5 games, 50 sets, 10,000 cards, 100 sellers, 100,000+ listings
- 9 SSR routes (homepage, search, card detail, game detail, games list, sellers, set detail, cart, seller detail)
- JSON file-based database with configurable simulated latency (1-5ms)
- Identical data, identical UI, identical server-side work

## Frameworks

| Directory | Framework | Server |
|-----------|-----------|--------|
| `one/` | One | Bun |
| `tanstack/` | TanStack Start | Node |
| `next/` | Next.js | Node |

## Run it

On GitHub: Actions, Benchmark, Run workflow. It takes a One version, runs on a free standard runner and puts the report on the run's summary page.

On your machine, with Node 24 and [One](https://onestack.dev/docs/installation) installed:

```sh
for app in . one tanstack next; do (cd $app && npm ci); done
node bench.mjs
```

`bench.mjs` builds each app three times, checks that every app renders the same content on every page, and then loads one server at a time. Each round runs every server on the same URLs, and the next round reverses the order.

| Variable | Default | |
|----------|---------|-------------|
| `ROUNDS` | `4` | Times each server runs |
| `SECONDS` | `5` | Seconds per page |
| `CONNECTIONS` | `50` | Concurrent connections |
| `ONLY` | all | Some of `one,tanstack,next` |
| `SKIP_BUILD` | | Set it to use the builds that are there |
| `DB_DELAY_MIN`, `DB_DELAY_MAX` | `1`, `5` | Database delay in ms. `DB_DELAY_ENABLED=false` turns it off |

The load generator shares the machine with the server, so compare the frameworks with each other and not with another machine's numbers.

### EKS Benchmark (all frameworks)

For cloud benchmarking on AWS EKS with k6 load testing, see the [EKS benchmark docs](./benchmark.sh) and [infrastructure setup](./lib/minimum-policy.json).

```sh
AWS_PROFILE=<profile> FRAMEWORK=next ./benchmark.sh
```

## Data

Shared test data lives in `data/` and is symlinked into each framework directory. Generate fresh data with:

```sh
npx tsx lib/generate-data.ts
```

## Phone app

`phone/run.mjs` compares cold start and memory of one phone app in One and React Native on an Android emulator. The app is [Saldoa's](https://github.com/pythonhubdev/saldoa-mobile-bench), fetched when it runs. GitHub's free runners have no GPU, so it does not measure smoothness.

Run the **Phone app** workflow, or `node phone/run.mjs one=one.apk reactnative=reactnative.apk` with an emulator connected.

## License

MIT
