// cold start and memory of the same app in several frameworks, on one Android emulator
//
// the apps are Saldoa's (github.com/pythonhubdev/saldoa-mobile-bench), built for x86_64. an emulator without a GPU draws
// on the CPU, so this leaves out smoothness and touch lag: those need a phone
//
//   ROUNDS=8 node phone/run.mjs one=one.apk reactnative=reactnative.apk
import { execFileSync } from 'node:child_process'
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'
import { cpus } from 'node:os'

const rounds = Number(process.env.ROUNDS ?? 8)
const apps = process.argv.slice(2).map((arg) => ({ id: arg.split('=')[0], apk: arg.split('=')[1] }))
const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8', maxBuffer: 1 << 26 })
const shell = (command) => adb('shell', command)
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))
const median = (all) => [...all].sort((a, b) => a - b)[all.length >> 1]
const pss = (name) => Number(/TOTAL PSS:\s+(\d+)/.exec(shell(`dumpsys meminfo ${name}`))[1]) / 1024

async function find(label) {
  for (let tries = 0; tries < 10; tries++) {
    try {
      shell('uiautomator dump /sdcard/ui.xml')
      for (const [node] of shell('cat /sdcard/ui.xml').matchAll(/<node [^>]*>/g)) {
        if (!node.includes(`text="${label}"`) && !node.includes(`content-desc="${label}"`)) continue
        const [left, top, right, bottom] = /bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(node).slice(1).map(Number)
        return [(left + right) >> 1, (top + bottom) >> 1]
      }
    } catch {}
    await sleep(500)
  }
  throw new Error(`"${label}" is not on the screen`)
}
const screenshot = (name) => writeFileSync(`${name}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 26 }))

for (const app of apps) {
  Object.assign(app, { package: `in.saldoa.bench.${app.id}`, start: [], ready: [], welcome: [], home: [], activity: [] })
  adb('install', '-r', app.apk)
  shell(`cmd package compile -m speed -f ${app.package}`)
  app.activityName = shell(`cmd package resolve-activity --brief ${app.package}`).trim().split('\n').pop()
}

// each round starts every app from nothing, and the next one reverses the order. the first round only warms up
for (let round = 0; round <= rounds; round++) {
  for (const app of round % 2 ? apps : [...apps].reverse()) {
    shell(`am force-stop ${app.package}`)
    await sleep(1500)
    adb('logcat', '-c')
    const time = Number(/TotalTime: (\d+)/.exec(shell(`am start -W -n ${app.activityName}`))[1])
    await sleep(round > 3 ? 1500 : 4000)
    // from android's start request to the app's own line for the welcome screen
    const log = adb('logcat', '-d', '-v', 'epoch')
    const asked = /^\s*([\d.]+) .*START u0 .*in\.saldoa\.bench/m.exec(log), ready = /^\s*([\d.]+) .*SALDOABENCH welcome_ready/m.exec(log)
    if (!asked || !ready) throw new Error(`${app.id} logged no welcome screen`)
    if (round) app.start.push(time), app.ready.push((ready[1] - asked[1]) * 1000)
    if (round > 3) continue
    const welcome = pss(app.package)
    const [x, y] = (app.login ??= await find('Log in'))
    shell(`input tap ${x} ${y}`)
    await sleep(3000)
    const home = pss(app.package)
    const [tabX, tabY] = (app.tab ??= await find('Activity'))
    shell(`input tap ${tabX} ${tabY}`)
    await sleep(2000)
    if (!round) screenshot(`${app.id}-activity`)
    for (let fling = 0; fling < 6; fling++) {
      shell('input swipe 540 1700 540 500 120')
      await sleep(700)
    }
    await sleep(4000)
    if (!round) screenshot(`${app.id}-flung`)
    if (round) [app.welcome, app.home, app.activity].forEach((all, at) => all.push([welcome, home, pss(app.package)][at]))
  }
  console.log(`round ${round} of ${rounds}`, apps.map((app) => `${app.id} ${app.start.at(-1) ?? 'warm'}`).join(', '))
}

const range = (all) => `${median(all).toFixed(0)} (${Math.min(...all).toFixed(0)}-${Math.max(...all).toFixed(0)})`
const row = (name, key) => `| ${name} | ${apps.map((app) => range(app[key])).join(' | ')} |`
const report = `# Phone app, Android emulator

${new Date().toISOString().slice(0, 16)}Z on ${cpus()[0].model}, ${cpus().length} cores, Android ${shell('getprop ro.build.version.release').trim()} x86_64, drawing on the CPU. ${rounds} cold starts and 3 memory runs each, median (range). Compare the apps with each other, not these numbers with a phone's.

| Lower is better | ${apps.map((app) => app.id).join(' | ')} |
| --- |${' ---: |'.repeat(apps.length)}
${row('Cold start to the first frame, ms', 'start')}
${row('Cold start to the Welcome screen, by the app itself, ms', 'ready')}
${row('Memory on Welcome, MB', 'welcome')}
${row('Memory on Home, MB', 'home')}
${row('Memory after 6 flings of a 10,000 row list, MB', 'activity')}
| App file, MB | ${apps.map((app) => (readFileSync(app.apk).length / 1e6).toFixed(1)).join(' | ')} |
`
console.log(report)
writeFileSync('phone-results.json', JSON.stringify(apps, null, 2))
writeFileSync('PHONE.md', report)
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, report)
