#!/bin/bash
set -e

PORT=3899
RESULTS_FILE="/tmp/bench-results.json"
JSON_TMP="/tmp/bench-autocannon-output.json"
echo "[]" > "$RESULTS_FILE"

ROUTES=(
  "Card|/cards/pokemon-set-05-100"
  "Cart|/cart"
  "Homepage|/"
  "Sellers|/sellers"
)

kill_port() {
  lsof -ti:$PORT | xargs kill -9 2>/dev/null || true
  sleep 2
}

wait_for_server() {
  local max_wait=$1
  local elapsed=0
  while ! curl -s -o /dev/null -w "%{http_code}" http://localhost:$PORT/ | grep -q "200"; do
    sleep 1
    elapsed=$((elapsed + 1))
    if [ $elapsed -ge $max_wait ]; then
      echo "ERROR: Server did not start within ${max_wait}s"
      return 1
    fi
  done
  echo "Server ready after ${elapsed}s"
}

warmup() {
  local url=$1
  echo "  Warmup: 10c..."
  autocannon -c 10 -d 10 "$url" > /dev/null 2>&1
  echo "  Warmup: 50c..."
  autocannon -c 50 -d 10 "$url" > /dev/null 2>&1
  echo "  Warmup: 200c..."
  autocannon -c 200 -d 10 "$url" > /dev/null 2>&1
}

run_test() {
  local framework=$1
  local mode=$2
  local route_name=$3
  local route_path=$4

  local url="http://localhost:$PORT${route_path}"
  echo ""
  echo "=== Testing: $framework ($mode) - $route_name ($route_path) ==="

  warmup "$url"

  echo "  Cooldown 15s..."
  sleep 15

  echo "  Main test: 500c x 60s..."
  autocannon -c 500 -d 60 -j "$url" > "$JSON_TMP" 2>/dev/null

  # extract metrics with python3
  python3 << PYEOF
import json

with open("$JSON_TMP") as f:
    data = json.load(f)

rps = data.get("requests", {}).get("average", 0)
p50 = data.get("latency", {}).get("p50", 0)
p99 = data.get("latency", {}).get("p99", 0)

with open("$RESULTS_FILE") as f:
    results = json.load(f)

results.append({
    "framework": "$framework",
    "mode": "$mode",
    "route": "$route_name",
    "path": "$route_path",
    "rps": rps,
    "p50": p50,
    "p99": p99
})

with open("$RESULTS_FILE", "w") as f:
    json.dump(results, f)

print(f"  Result: {rps} r/s | p50={p50}ms | p99={p99}ms")
PYEOF
}

# ============================================================
# ONE - Single Process
# ============================================================
echo ""
echo "######################################################"
echo "# ONE - Single Process"
echo "######################################################"
kill_port
cd ~/github/one-bench/one
NODE_ENV=production npx one serve --port $PORT &
SERVER_PID=$!
sleep 5
wait_for_server 30

for route_info in "${ROUTES[@]}"; do
  IFS='|' read -r route_name route_path <<< "$route_info"
  run_test "One" "single" "$route_name" "$route_path"
done

kill_port

# ============================================================
# ONE - 4 Workers
# ============================================================
echo ""
echo "######################################################"
echo "# ONE - 4 Workers"
echo "######################################################"
kill_port
cd ~/github/one-bench/one
ONE_WORKERS=4 NODE_ENV=production npx one serve --port $PORT &
SERVER_PID=$!
sleep 8
wait_for_server 30

for route_info in "${ROUTES[@]}"; do
  IFS='|' read -r route_name route_path <<< "$route_info"
  run_test "One" "4-workers" "$route_name" "$route_path"
done

kill_port

# ============================================================
# ONE - 8 Workers
# ============================================================
echo ""
echo "######################################################"
echo "# ONE - 8 Workers"
echo "######################################################"
kill_port
cd ~/github/one-bench/one
ONE_WORKERS=8 NODE_ENV=production npx one serve --port $PORT &
SERVER_PID=$!
sleep 8
wait_for_server 30

for route_info in "${ROUTES[@]}"; do
  IFS='|' read -r route_name route_path <<< "$route_info"
  run_test "One" "8-workers" "$route_name" "$route_path"
done

kill_port

# ============================================================
# TANSTACK START - Single Process
# ============================================================
echo ""
echo "######################################################"
echo "# TanStack Start - Single Process"
echo "######################################################"
kill_port
cd ~/github/one-bench/tanstack
PORT=$PORT NODE_ENV=production node .output/server/index.mjs &
SERVER_PID=$!
sleep 5
wait_for_server 30

for route_info in "${ROUTES[@]}"; do
  IFS='|' read -r route_name route_path <<< "$route_info"
  run_test "TanStack" "single" "$route_name" "$route_path"
done

kill_port

# ============================================================
# PRINT RESULTS
# ============================================================
echo ""
echo ""
python3 << 'PYEOF'
import json

with open("/tmp/bench-results.json") as f:
    results = json.load(f)

print("## Full Benchmark Results")
print("")
print("| Framework | Mode | Route | Throughput (r/s) | p50 (ms) | p99 (ms) |")
print("|-----------|------|-------|-----------------|----------|----------|")
for r in results:
    print(f"| {r['framework']} | {r['mode']} | {r['route']} | {r['rps']:.1f} | {r['p50']:.1f} | {r['p99']:.1f} |")

print("")
print("## Summary Comparison (by route) - Throughput")
print("")

routes_seen = []
for r in results:
    if r['route'] not in routes_seen:
        routes_seen.append(r['route'])

print("| Route | One (single) | One (4w) | One (8w) | TanStack | Best |")
print("|-------|-------------|----------|----------|----------|------|")

for route in routes_seen:
    entries = {r['framework']+'-'+r['mode']: r for r in results if r['route'] == route}

    one_s = entries.get('One-single', {}).get('rps', 0)
    one_4 = entries.get('One-4-workers', {}).get('rps', 0)
    one_8 = entries.get('One-8-workers', {}).get('rps', 0)
    ts = entries.get('TanStack-single', {}).get('rps', 0)

    vals = {'One(1)': one_s, 'One(4w)': one_4, 'One(8w)': one_8, 'TS': ts}
    best = max(vals, key=vals.get)

    print(f"| {route} | {one_s:.0f} r/s | {one_4:.0f} r/s | {one_8:.0f} r/s | {ts:.0f} r/s | {best} |")

print("")
print("## Summary Comparison (by route) - Latency p50")
print("")

print("| Route | One (single) | One (4w) | One (8w) | TanStack | Best |")
print("|-------|-------------|----------|----------|----------|------|")

for route in routes_seen:
    entries = {r['framework']+'-'+r['mode']: r for r in results if r['route'] == route}

    one_s = entries.get('One-single', {}).get('p50', 99999)
    one_4 = entries.get('One-4-workers', {}).get('p50', 99999)
    one_8 = entries.get('One-8-workers', {}).get('p50', 99999)
    ts = entries.get('TanStack-single', {}).get('p50', 99999)

    vals = {'One(1)': one_s, 'One(4w)': one_4, 'One(8w)': one_8, 'TS': ts}
    best = min(vals, key=vals.get)

    print(f"| {route} | {one_s:.0f} ms | {one_4:.0f} ms | {one_8:.0f} ms | {ts:.0f} ms | {best} |")

print("")
print("## Summary Comparison (by route) - Latency p99")
print("")

print("| Route | One (single) | One (4w) | One (8w) | TanStack | Best |")
print("|-------|-------------|----------|----------|----------|------|")

for route in routes_seen:
    entries = {r['framework']+'-'+r['mode']: r for r in results if r['route'] == route}

    one_s = entries.get('One-single', {}).get('p99', 99999)
    one_4 = entries.get('One-4-workers', {}).get('p99', 99999)
    one_8 = entries.get('One-8-workers', {}).get('p99', 99999)
    ts = entries.get('TanStack-single', {}).get('p99', 99999)

    vals = {'One(1)': one_s, 'One(4w)': one_4, 'One(8w)': one_8, 'TS': ts}
    best = min(vals, key=vals.get)

    print(f"| {route} | {one_s:.0f} ms | {one_4:.0f} ms | {one_8:.0f} ms | {ts:.0f} ms | {best} |")
PYEOF

echo ""
echo "Benchmark complete!"
