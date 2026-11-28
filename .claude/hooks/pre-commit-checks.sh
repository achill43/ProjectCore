#!/usr/bin/env bash
# Claude Code PostToolUse hook that mirrors .pre-commit-config.yaml for the
# Python file Claude just wrote or edited.
#
#   pre-commit-checks.sh lint    ruff, isort and pyright, run through pre-commit
#                                itself so versions and args match the config
#   pre-commit-checks.sh pytest  the backend test suite (registered as an async
#                                hook, because the suite takes about a minute)
#
# Exit 2 sends stderr back to Claude; exit 0 stays silent.

set -u

root="${CLAUDE_PROJECT_DIR:-$(cd "$(dirname "$0")/../.." && pwd)}"
cd "$root" || exit 0

file=$(jq -r '.tool_input.file_path // empty')
case "$file" in
  "$root"/.venv/*) exit 0 ;;
  "$root"/*.py) ;;
  *) exit 0 ;;
esac

lint() {
  [ -f "$file" ] || exit 0
  local pre_commit="$root/.venv/bin/pre-commit"
  [ -x "$pre_commit" ] || pre_commit=$(command -v pre-commit) || exit 0

  local hook out failed=""
  for hook in ruff-check ruff-format isort pyright; do
    out=$("$pre_commit" run "$hook" --color=never --files "$file" 2>&1) && continue
    # The ruff hooks and isort also exit non-zero after fixing the file; only
    # an "exit code" line means the hook itself failed (for ruff-check, that
    # errors are left which --fix could not fix).
    if grep -q -- '- exit code:' <<<"$out"; then
      failed+="$out"$'\n'
    fi
  done

  [ -z "$failed" ] && exit 0
  head -n 100 <<<"$failed" >&2
  exit 2
}

run_tests() {
  # Same command as the pre-commit pytest hook when the backend container is
  # up; otherwise the local venv, the way CI runs the suite.
  if [ "$(docker inspect -f '{{.State.Running}}' sto_project-backend-1 2>/dev/null)" = true ]; then
    docker exec sto_project-backend-1 pytest --asyncio-mode=auto --disable-warnings -q --tb=short tests/
  else
    cd backend/src &&
      PYTHONPATH=. "$root/.venv/bin/pytest" --asyncio-mode=auto --disable-warnings -q --tb=short tests/
  fi
}

pytest_suite() {
  # Edits arrive faster than the suite runs, and parallel runs would share
  # backend/src/test.db. Each edit raises a pending flag; only the holder of
  # the lock runs tests, and it reruns them until no flag is left.
  local lock="${TMPDIR:-/tmp}/sto_project-claude-pytest"
  local holder out="" status=0
  touch "$lock.pending"

  while [ -e "$lock.pending" ]; do
    if ! mkdir "$lock.d" 2>/dev/null; then
      holder=$(cat "$lock.d/pid" 2>/dev/null)
      if [ -z "$holder" ] || kill -0 "$holder" 2>/dev/null; then
        exit 0
      fi
      rm -rf "$lock.d" # left behind by a killed run
      continue
    fi
    echo $$ >"$lock.d/pid"

    sleep 3 # let the lint hook finish rewriting the file
    while [ -e "$lock.pending" ]; do
      rm -f "$lock.pending"
      out=$(run_tests 2>&1) && status=0 || status=$?
    done
    rm -rf "$lock.d"
  done

  [ "$status" -eq 0 ] && exit 0
  {
    echo "pytest failed (exit $status) after editing ${file#"$root"/}:"
    tail -n 60 <<<"$out"
  } >&2
  exit 2
}

case "${1:-}" in
  lint) lint ;;
  pytest) pytest_suite ;;
  *) echo "usage: $0 lint|pytest" >&2; exit 1 ;;
esac
