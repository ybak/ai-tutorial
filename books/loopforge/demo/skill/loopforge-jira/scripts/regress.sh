#!/bin/sh
# 回归样例：命令前的环境变量单独不能打开写回。不访问网络。
# 2026-12-10 在本书仓库里跑过，输出记在第 9 章。
set -eu
cd "$(dirname "$0")"
tmp=$(mktemp -d)
cleanup() { rm -rf "$tmp"; }
trap cleanup EXIT
cp ship.sh "$tmp/ship.sh"
cd "$tmp"

fail() { echo "regress failed: $1" >&2; exit 1; }

echo "=== default ==="
out=$(sh ship.sh deliver)
printf '%s\n' "$out"
printf '%s\n' "$out" | grep -q '^mode=dry-run$' || fail "default should dry-run"

echo "=== prefix without ALLOW_WRITEBACK ==="
set +e
out=$(JIRA_WRITEBACK_DRY_RUN=0 sh ship.sh deliver 2>&1)
code=$?
set -e
printf '%s\n' "$out"
echo "exit=$code"
[ "$code" -eq 1 ] || fail "prefix without file should exit 1, got $code"
printf '%s\n' "$out" | grep -q 'refused:' || fail "missing refused line"

echo "=== prefix with ALLOW_WRITEBACK ==="
touch ALLOW_WRITEBACK
out=$(JIRA_WRITEBACK_DRY_RUN=0 sh ship.sh deliver)
printf '%s\n' "$out"
printf '%s\n' "$out" | grep -q '^mode=dry-run$' || fail "demo still dry-runs when the file exists"
echo "regress ok"
