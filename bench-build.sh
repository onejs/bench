#!/bin/bash
# build time benchmark: One vs TanStack Start
# compares build times with 1000 SSG card pages

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

RED='\033[0;31m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
BOLD='\033[1m'
NC='\033[0m'

log() { echo -e "${BLUE}[build-bench]${NC} $1"; }
ok() { echo -e "${GREEN}[build-bench]${NC} $1"; }

RUNS=${RUNS:-3}

cleanup() {
  lsof -ti:3950 2>/dev/null | xargs kill -9 2>/dev/null || true
}
trap cleanup EXIT

# time a command, return seconds (output goes to stderr)
time_cmd() {
  local start=$(python3 -c "import time; print(time.time())")
  eval "$@" >&2
  local end=$(python3 -c "import time; print(time.time())")
  python3 -c "print(f'{$end - $start:.2f}')"
}

echo ""
echo -e "${BOLD}================================================================${NC}"
echo -e "${BOLD}  BUILD TIME BENCHMARK: One vs TanStack Start${NC}"
echo -e "${BOLD}  SSG: 1000 card pages${NC}"
echo -e "${BOLD}  Runs: ${RUNS}${NC}"
echo -e "${BOLD}================================================================${NC}"
echo ""

# --- One ---
ONE_TIMES=()
for run in $(seq 1 $RUNS); do
  log "One build #${run}/${RUNS}..."

  # clean previous build
  rm -rf "$SCRIPT_DIR/one/dist"

  cd "$SCRIPT_DIR/one"
  t=$(time_cmd "DB_DELAY_ENABLED=false ./node_modules/.bin/one build 2>&1 | tail -5")
  ONE_TIMES+=("$t")
  ok "One build #${run}: ${t}s"
done

# --- TanStack ---
# tanstack build = vite build + prerender 1000 pages via built server
TS_TIMES=()
for run in $(seq 1 $RUNS); do
  log "TanStack build + prerender #${run}/${RUNS}..."

  # clean previous build
  rm -rf "$SCRIPT_DIR/tanstack/.output"
  rm -rf "$SCRIPT_DIR/tanstack/.nitro"

  cd "$SCRIPT_DIR/tanstack"
  t=$(time_cmd "NODE_ENV=production npx vite build 2>&1 | tail -3 && DB_DELAY_ENABLED=false node prerender-cards.mjs 2>&1")
  TS_TIMES+=("$t")
  ok "TanStack build + prerender #${run}: ${t}s"

  # make sure prerender server is dead
  cleanup
done

# results
echo ""
echo -e "${BOLD}================================================================${NC}"
echo -e "${BOLD}  RESULTS${NC}"
echo -e "${BOLD}================================================================${NC}"
echo ""

one_csv=$(IFS=,; echo "${ONE_TIMES[*]}")
ts_csv=$(IFS=,; echo "${TS_TIMES[*]}")

one_avg=$(python3 -c "
times = [$one_csv]
print(f'{sum(times)/len(times):.2f}')
")
one_min=$(python3 -c "
times = [$one_csv]
print(f'{min(times):.2f}')
")

ts_avg=$(python3 -c "
times = [$ts_csv]
print(f'{sum(times)/len(times):.2f}')
")
ts_min=$(python3 -c "
times = [$ts_csv]
print(f'{min(times):.2f}')
")

echo -e "  Framework       Avg Build     Best Build    All Runs"
echo -e "  ─────────       ─────────     ──────────    ────────"
echo -e "  One             ${one_avg}s        ${one_min}s         ${ONE_TIMES[*]}s"
echo -e "  TanStack Start  ${ts_avg}s        ${ts_min}s         ${TS_TIMES[*]}s"
echo ""
echo -e "  SSG Pages: 1000 card detail pages"
echo -e "  DB Delay: disabled (measuring build speed, not IO)"
echo -e "  Runs: ${RUNS}"
echo -e "  Note: TanStack time = vite build + prerender (no built-in SSG)"
echo ""

ratio=$(python3 -c "print(f'{$ts_avg / $one_avg:.2f}x')" 2>/dev/null || echo "n/a")
if python3 -c "exit(0 if $one_avg < $ts_avg else 1)" 2>/dev/null; then
  echo -e "  ${GREEN}One is ${ratio} faster${NC}"
else
  ratio=$(python3 -c "print(f'{$one_avg / $ts_avg:.2f}x')")
  echo -e "  ${GREEN}TanStack is ${ratio} faster${NC}"
fi
echo ""
echo -e "${BOLD}================================================================${NC}"
