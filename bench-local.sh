#!/bin/bash
# local benchmark comparing One vs TanStack Start
# uses the same k6-style traffic distribution as the platformatic benchmark

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ONE_PORT=3899
TANSTACK_PORT=3900
DURATION=${DURATION:-30}
CONNECTIONS=${CONNECTIONS:-100}

RED='\033[0;31m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
BOLD='\033[1m'
NC='\033[0m'

log() { echo -e "${BLUE}[bench]${NC} $1"; }
ok() { echo -e "${GREEN}[bench]${NC} $1"; }

cleanup() {
  log "cleaning up servers..."
  lsof -ti:$ONE_PORT 2>/dev/null | xargs kill -9 2>/dev/null || true
  lsof -ti:$TANSTACK_PORT 2>/dev/null | xargs kill -9 2>/dev/null || true
}
trap cleanup EXIT

# check autocannon
if ! command -v autocannon &>/dev/null; then
  log "installing autocannon..."
  npm install -g autocannon
fi

# game/set/card/seller slugs from the data
GAME_SLUGS=("pokemon" "magic" "yugioh" "digimon" "onepiece")
SET_SLUGS=("scarlet-violet" "paldea-evolved" "murders-at-karlov-manor" "phantom-nightmare")
SEARCH_QUERIES=("pikachu" "charizard" "dragon" "rare" "ex" "magic" "yugioh")

# generate a random card ID matching their format
random_card_id() {
  local game=${GAME_SLUGS[$((RANDOM % ${#GAME_SLUGS[@]}))]}
  local set_num=$(printf "%02d" $((RANDOM % 10 + 1)))
  local card_num=$(printf "%03d" $((RANDOM % 200 + 1)))
  echo "${game}-set-${set_num}-${card_num}"
}

# benchmark a single URL
bench_url() {
  local name=$1
  local url=$2
  local conns=${3:-$CONNECTIONS}
  local dur=${4:-$DURATION}
  autocannon -c "$conns" -d "$dur" -j "$url" 2>/dev/null
}

# run full benchmark for a framework
run_benchmark() {
  local name=$1
  local base=$2

  echo ""
  echo -e "${BOLD}================================================================${NC}"
  echo -e "${BOLD}  BENCHMARKING: $name${NC}"
  echo -e "${BOLD}  Base URL: $base${NC}"
  echo -e "${BOLD}  Connections: $CONNECTIONS, Duration: ${DURATION}s per test${NC}"
  echo -e "${BOLD}================================================================${NC}"

  # warmup
  log "warming up $name..."
  for path in "/" "/games" "/search" "/sellers" "/cart"; do
    curl -s -o /dev/null "$base$path" 2>/dev/null || true
  done
  # additional warmup with autocannon
  autocannon -c 20 -d 5 "$base/" >/dev/null 2>&1 || true
  ok "warmup complete"

  # run each route category matching their traffic distribution
  # 20% homepage
  log "testing homepage (20% weight)..."
  local home=$(bench_url "homepage" "$base/")
  local home_rps=$(echo "$home" | python3 -c "import sys,json; print(json.load(sys.stdin)['requests']['average'])")
  local home_lat=$(echo "$home" | python3 -c "import sys,json; print(json.load(sys.stdin)['latency']['average'])")
  local home_p99=$(echo "$home" | python3 -c "import sys,json; print(json.load(sys.stdin)['latency']['p99'])")
  echo "  homepage:     ${home_rps} req/s  avg ${home_lat}ms  p99 ${home_p99}ms"

  # 25% search
  log "testing search (25% weight)..."
  local query=${SEARCH_QUERIES[$((RANDOM % ${#SEARCH_QUERIES[@]}))]}
  local search=$(bench_url "search" "$base/search?q=${query}&page=1&limit=24&order=asc")
  local search_rps=$(echo "$search" | python3 -c "import sys,json; print(json.load(sys.stdin)['requests']['average'])")
  local search_lat=$(echo "$search" | python3 -c "import sys,json; print(json.load(sys.stdin)['latency']['average'])")
  local search_p99=$(echo "$search" | python3 -c "import sys,json; print(json.load(sys.stdin)['latency']['p99'])")
  echo "  search:       ${search_rps} req/s  avg ${search_lat}ms  p99 ${search_p99}ms"

  # 20% card detail
  log "testing card detail (20% weight)..."
  local card_id=$(random_card_id)
  local card=$(bench_url "card" "$base/cards/${card_id}")
  local card_rps=$(echo "$card" | python3 -c "import sys,json; print(json.load(sys.stdin)['requests']['average'])")
  local card_lat=$(echo "$card" | python3 -c "import sys,json; print(json.load(sys.stdin)['latency']['average'])")
  local card_p99=$(echo "$card" | python3 -c "import sys,json; print(json.load(sys.stdin)['latency']['p99'])")
  echo "  card detail:  ${card_rps} req/s  avg ${card_lat}ms  p99 ${card_p99}ms"

  # 15% game detail
  log "testing game detail (15% weight)..."
  local game=${GAME_SLUGS[$((RANDOM % ${#GAME_SLUGS[@]}))]}
  local gamed=$(bench_url "game" "$base/games/${game}")
  local game_rps=$(echo "$gamed" | python3 -c "import sys,json; print(json.load(sys.stdin)['requests']['average'])")
  local game_lat=$(echo "$gamed" | python3 -c "import sys,json; print(json.load(sys.stdin)['latency']['average'])")
  local game_p99=$(echo "$gamed" | python3 -c "import sys,json; print(json.load(sys.stdin)['latency']['p99'])")
  echo "  game detail:  ${game_rps} req/s  avg ${game_lat}ms  p99 ${game_p99}ms"

  # 10% games list
  log "testing games list (10% weight)..."
  local games=$(bench_url "games" "$base/games")
  local games_rps=$(echo "$games" | python3 -c "import sys,json; print(json.load(sys.stdin)['requests']['average'])")
  local games_lat=$(echo "$games" | python3 -c "import sys,json; print(json.load(sys.stdin)['latency']['average'])")
  local games_p99=$(echo "$games" | python3 -c "import sys,json; print(json.load(sys.stdin)['latency']['p99'])")
  echo "  games list:   ${games_rps} req/s  avg ${games_lat}ms  p99 ${games_p99}ms"

  # 5% sellers
  log "testing sellers (5% weight)..."
  local sell=$(bench_url "sellers" "$base/sellers")
  local sell_rps=$(echo "$sell" | python3 -c "import sys,json; print(json.load(sys.stdin)['requests']['average'])")
  local sell_lat=$(echo "$sell" | python3 -c "import sys,json; print(json.load(sys.stdin)['latency']['average'])")
  local sell_p99=$(echo "$sell" | python3 -c "import sys,json; print(json.load(sys.stdin)['latency']['p99'])")
  echo "  sellers:      ${sell_rps} req/s  avg ${sell_lat}ms  p99 ${sell_p99}ms"

  # 5% set detail
  log "testing set detail (5% weight)..."
  local setslug=${SET_SLUGS[$((RANDOM % ${#SET_SLUGS[@]}))]}
  local setd=$(bench_url "set" "$base/sets/${setslug}?page=1")
  local set_rps=$(echo "$setd" | python3 -c "import sys,json; print(json.load(sys.stdin)['requests']['average'])")
  local set_lat=$(echo "$setd" | python3 -c "import sys,json; print(json.load(sys.stdin)['latency']['average'])")
  local set_p99=$(echo "$setd" | python3 -c "import sys,json; print(json.load(sys.stdin)['latency']['p99'])")
  echo "  set detail:   ${set_rps} req/s  avg ${set_lat}ms  p99 ${set_p99}ms"

  # calculate weighted average
  local weighted_rps=$(python3 -c "
rps = [($home_rps,20), ($search_rps,25), ($card_rps,20), ($game_rps,15), ($games_rps,10), ($sell_rps,5), ($set_rps,5)]
print(f'{sum(r*w for r,w in rps)/100:.1f}')
")
  local weighted_lat=$(python3 -c "
lat = [($home_lat,20), ($search_lat,25), ($card_lat,20), ($game_lat,15), ($games_lat,10), ($sell_lat,5), ($set_lat,5)]
print(f'{sum(r*w for r,w in lat)/100:.2f}')
")
  local weighted_p99=$(python3 -c "
p99 = [($home_p99,20), ($search_p99,25), ($card_p99,20), ($game_p99,15), ($games_p99,10), ($sell_p99,5), ($set_p99,5)]
print(f'{sum(r*w for r,w in p99)/100:.2f}')
")

  echo ""
  echo -e "${BOLD}  WEIGHTED AVERAGE:${NC}"
  echo -e "    Throughput: ${GREEN}${weighted_rps} req/s${NC}"
  echo -e "    Avg Latency: ${GREEN}${weighted_lat}ms${NC}"
  echo -e "    p99 Latency: ${weighted_p99}ms"
  echo ""

  # return results for comparison
  eval "${name}_RPS=${weighted_rps}"
  eval "${name}_LAT=${weighted_lat}"
  eval "${name}_P99=${weighted_p99}"
}

# start One
log "starting One server on port $ONE_PORT..."
cd "$SCRIPT_DIR/one"
NODE_ENV=production npx one serve --port $ONE_PORT &>/dev/null &
sleep 3

# verify
if ! curl -s -o /dev/null -w "%{http_code}" "http://localhost:$ONE_PORT/" | grep -q 200; then
  echo "ERROR: One server failed to start"
  exit 1
fi
ok "One server running on port $ONE_PORT"

# start TanStack
log "starting TanStack server on port $TANSTACK_PORT..."
cd "$SCRIPT_DIR/tanstack"
PORT=$TANSTACK_PORT NODE_ENV=production node .output/server/index.mjs &>/dev/null &
sleep 3

if ! curl -s -o /dev/null -w "%{http_code}" "http://localhost:$TANSTACK_PORT/" | grep -q 200; then
  echo "ERROR: TanStack server failed to start"
  exit 1
fi
ok "TanStack server running on port $TANSTACK_PORT"

# run benchmarks
run_benchmark "One" "http://localhost:$ONE_PORT"
run_benchmark "TanStack" "http://localhost:$TANSTACK_PORT"

# final comparison
echo ""
echo "================================================================"
echo -e "${BOLD}  FINAL COMPARISON: One vs TanStack Start${NC}"
echo "================================================================"
echo ""
echo -e "  Framework       Throughput       Avg Latency      p99 Latency"
echo -e "  ─────────       ──────────       ───────────      ───────────"
echo -e "  One             ${One_RPS} req/s    ${One_LAT}ms          ${One_P99}ms"
echo -e "  TanStack Start  ${TanStack_RPS} req/s    ${TanStack_LAT}ms          ${TanStack_P99}ms"
echo ""
echo "  Config: ${CONNECTIONS} connections, ${DURATION}s per route, single process"
echo "  Data: same JSON files (10k cards, 50k listings, 100 sellers)"
echo "  Both using 1-5ms simulated DB delay"
echo ""
echo "================================================================"
