// post-build prerender: starts the built server, fetches 1000 card pages, saves as static HTML
import { readFileSync, mkdirSync, writeFileSync } from 'fs'
import { join } from 'path'
import { spawn } from 'child_process'

const PORT = 3950
const CONCURRENCY = 20
const cards = JSON.parse(readFileSync(join(process.cwd(), 'data/cards.json'), 'utf-8'))
const cardIds = cards.slice(0, 1000).map(c => c.id)

// start server
const server = spawn('node', ['.output/server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), NODE_ENV: 'production', DB_DELAY_ENABLED: 'false' },
  stdio: 'pipe',
})

// wait for server to be ready
await new Promise((resolve, reject) => {
  const timeout = setTimeout(() => reject(new Error('server start timeout')), 15000)
  const check = async () => {
    try {
      const res = await fetch(`http://localhost:${PORT}/`)
      if (res.ok) { clearTimeout(timeout); resolve() }
      else setTimeout(check, 200)
    } catch { setTimeout(check, 200) }
  }
  setTimeout(check, 500)
})

// prerender in batches
const outDir = join(process.cwd(), '.output/public/static-cards')
mkdirSync(outDir, { recursive: true })

let done = 0
async function renderCard(id) {
  const res = await fetch(`http://localhost:${PORT}/static-cards/${id}`)
  const html = await res.text()
  const cardDir = join(outDir, id)
  mkdirSync(cardDir, { recursive: true })
  writeFileSync(join(cardDir, 'index.html'), html)
  done++
  if (done % 100 === 0) process.stdout.write(`  prerendered ${done}/${cardIds.length}\n`)
}

// process in batches
for (let i = 0; i < cardIds.length; i += CONCURRENCY) {
  const batch = cardIds.slice(i, i + CONCURRENCY)
  await Promise.all(batch.map(renderCard))
}

process.stdout.write(`  prerendered ${done}/${cardIds.length} pages\n`)
server.kill()
process.exit(0)
