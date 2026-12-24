// node bench.mjs: builds each app, checks that all serve the same pages, then loads one server at a time.
// every round runs each server on the same urls and the next round reverses the order, so a machine that
// speeds up or slows down meanwhile does not favor one of them. compare the ratios, not the raw numbers
//
//   ROUNDS=4 SECONDS=5 CONNECTIONS=50 ONLY=one-bun,next SKIP_BUILD=1 node bench.mjs
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { cpus, totalmem } from 'node:os'
import autocannon from 'autocannon'

const { ROUNDS = 4, SECONDS = 5, CONNECTIONS = 50, ONLY = '', SKIP_BUILD = '' } = process.env
const root = import.meta.dirname
const one = process.env.ONE_BIN ?? 'one'
const env = { ...process.env, NODE_ENV: 'production', HOST: '127.0.0.1' }

const version = (app, name) =>
  JSON.parse(readFileSync(`${root}/${app}/node_modules/${name}/package.json`, 'utf8')).version
const oneVersion = () => execFileSync(one, ['--version'], { encoding: 'utf8' }).match(/\d+\.\d+\.\d+\S*/)[0]

const apps = {
  one: { out: ['dist'], build: [one, 'build'], version: oneVersion },
  tanstack: {
    out: ['.output'],
    build: ['npx', 'vite', 'build'],
    version: () => version('tanstack', '@tanstack/react-start'),
  },
  next: { out: ['.next'], build: ['npm', 'run', 'build'], version: () => version('next', 'next') },
}
const servers = [
  { id: 'one-bun', app: 'one', name: 'One on Bun', start: [one, 'serve'] },
  { id: 'one-node', app: 'one', name: 'One on Node', start: ['node', 'dist/server/serve.mjs'] },
  { id: 'tanstack', app: 'tanstack', name: 'TanStack Start', start: ['node', '.output/server/index.mjs'] },
  { id: 'next', app: 'next', name: 'Next.js', start: ['node', 'node_modules/next/dist/bin/next', 'start'] },
].filter(({ id }) => !ONLY || ONLY.split(',').includes(id))

const data = (name) => JSON.parse(readFileSync(`${root}/data/${name}.json`, 'utf8'))
const card = data('cards')[1234]
const set = data('sets')[7]
const game = data('games')[0]
const seller = data('sellers')[3]
// path, share of the total, and a text that each app has to render
const routes = [
  ['Home', '/', 20, game.name],
  ['Search', '/search?q=dragon&page=1&limit=24&order=asc', 25, 'Dragon'],
  ['Card', `/cards/${card.id}`, 20, card.name],
  ['Game', `/games/${game.slug}`, 15, game.name],
  ['Games', '/games', 10, game.name],
  ['Sellers', '/sellers', 5, seller.name],
  ['Set', `/sets/${set.slug}?page=1`, 5, set.name],
]

const median = (values) => {
  const sorted = values.toSorted((a, b) => a - b)
  const middle = sorted.length >> 1
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}
const decode = (html) =>
  html.replace(/<!-- -->/g, '').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&')

async function start(server, port) {
  const child = spawn(server.start[0], server.start.slice(1), {
    cwd: `${root}/${server.app}`,
    env: { ...env, PORT: String(port) },
    stdio: ['ignore', 'ignore', 'inherit'],
    detached: true,
  })
  const url = `http://127.0.0.1:${port}`
  for (let i = 0; ; i++) {
    if (child.exitCode !== null) throw new Error(`${server.name} exited with ${child.exitCode}`)
    if ((await fetch(url).catch(() => null))?.ok) break
    if (i > 150) throw new Error(`${server.name} did not answer in 30 s`)
    await new Promise((done) => setTimeout(done, 200))
  }
  // the whole group: a cli may run its server in a child process
  const stop = () =>
    new Promise((done) => {
      child.once('exit', done)
      process.kill(-child.pid)
    })
  return { url, pid: child.pid, stop }
}

// resident memory of the server and every process it started, in MB
function memory(pid) {
  const rows = execFileSync('ps', ['-axo', 'pgid=,rss='], { encoding: 'utf8' }).trim().split('\n')
  return rows.map((row) => row.trim().split(/\s+/).map(Number))
    .reduce((sum, [group, rss]) => sum + (group === pid ? rss : 0), 0) / 1024
}

const load = (url, seconds) =>
  autocannon({ url, duration: seconds, connections: Number(CONNECTIONS) })

const builds = {}
for (const [name, app] of Object.entries(apps)) {
  if (!servers.some((server) => server.app === name)) continue
  if (SKIP_BUILD && app.out.every((out) => existsSync(`${root}/${name}/${out}`))) continue
  builds[name] = []
  for (let i = 0; i < 3; i++) {
    for (const out of app.out) rmSync(`${root}/${name}/${out}`, { recursive: true, force: true })
    const began = performance.now()
    execFileSync(app.build[0], app.build.slice(1), { cwd: `${root}/${name}`, env, stdio: ['ignore', 'ignore', 'inherit'] })
    builds[name].push((performance.now() - began) / 1000)
  }
  console.log(`${name} build ${median(builds[name]).toFixed(2)} s`)
}

const results = Object.fromEntries(
  servers.map(({ id }) => [id, { memory: [], routes: routes.map(() => ({ rps: [], p50: [], p99: [] })) }]),
)
for (let round = 0; round < Number(ROUNDS); round++) {
  for (const server of round % 2 ? servers.toReversed() : servers) {
    const running = await start(server, 4100 + servers.indexOf(server))
    try {
      for (const [name, path, , text] of routes) {
        const response = await fetch(running.url + path)
        const html = decode(await response.text())
        if (!response.ok || !html.includes(text)) throw new Error(`${server.name} ${name}: ${response.status}, no "${text}"`)
      }
      for (const [, path] of routes) await load(running.url + path, 1)
      for (const [index, [name, path]] of routes.entries()) {
        const run = await load(running.url + path, Number(SECONDS))
        if (run.non2xx || run.errors) throw new Error(`${server.name} ${name}: ${run.non2xx} bad answers, ${run.errors} errors`)
        const route = results[server.id].routes[index]
        route.rps.push(run.requests.average)
        route.p50.push(run.latency.p50)
        route.p99.push(run.latency.p99)
      }
      results[server.id].memory.push(memory(running.pid))
    } finally {
      await running.stop()
    }
    console.log(`round ${round + 1} ${server.name} done`)
  }
}

const weighted = (id, key) =>
  routes.reduce((sum, [, , share], i) => sum + (median(results[id].routes[i][key]) * share) / 100, 0)
// how many a second a visitor mix gets: a slow page takes more of the time than its share
const mixed = (id) =>
  1 / routes.reduce((sum, [, , share], i) => sum + share / 100 / median(results[id].routes[i].rps), 0)
const row = (cells) => `| ${cells.join(' | ')} |`
const whole = (value) => Math.round(value).toLocaleString('en-US')
const spread = (values) => `${whole(median(values))} (${whole(Math.min(...values))}-${whole(Math.max(...values))})`
const lines = [
  '# Results',
  '',
  `${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC on ${cpus()[0].model}, ${cpus().length} cores, ${Math.round(totalmem() / 2 ** 30)} GB, ${process.platform} ${process.arch}, Node ${process.versions.node}. ${ROUNDS} rounds of ${SECONDS} s per page, ${CONNECTIONS} connections, a database that takes 1 to 5 ms.`,
  '',
  'The load generator shares the machine with the server. Compare the frameworks with each other, not these numbers with another machine\'s.',
  '',
  row(['', ...servers.map(({ name }) => name)]),
  row(['---', ...servers.map(() => '---:')]),
  row(['Version', ...servers.map(({ app }) => apps[app].version())]),
  ...(Object.keys(builds).length
    ? [row(['Build, s', ...servers.map(({ app }) => (builds[app] ? median(builds[app]).toFixed(2) : ''))])]
    : []),
  row(['**Requests a second, all pages**', ...servers.map(({ id }) => `**${whole(mixed(id))}**`)]),
  ...routes.map(([name], i) => row([name, ...servers.map(({ id }) => spread(results[id].routes[i].rps))])),
  row(['Median latency, ms', ...servers.map(({ id }) => weighted(id, 'p50').toFixed(1))]),
  row(['p99 latency, ms', ...servers.map(({ id }) => weighted(id, 'p99').toFixed(1))]),
  row(['Memory after load, MB', ...servers.map(({ id }) => whole(median(results[id].memory)))]),
  '',
  'Pages show the median of the rounds with their range. The totals are for a mix of 20% home, 25% search, 20% card, 15% game, 10% games, 5% sellers and 5% set pages.',
  '',
]
writeFileSync(`${root}/RESULTS.md`, lines.join('\n'))
writeFileSync(`${root}/results.json`, JSON.stringify({ builds, results }, null, 2) + '\n')
console.log('\n' + lines.join('\n'))
