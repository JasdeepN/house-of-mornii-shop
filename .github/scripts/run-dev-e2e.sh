#!/usr/bin/env bash
# Starts the E2E workflow on `dev` with the full suite, waits for it, and exits
# non-zero unless it succeeds, so the failure lands on the calling (scheduled)
# run, whose notifications reach a person. A run dispatched with GITHUB_TOKEN
# is attributed to github-actions[bot], which notifies nobody.
#
# Needs: gh (GH_TOKEN with actions: write), GITHUB_REPOSITORY.
# E2E_TIER overrides the tier (default "all"), for a harmless dry run.
set -euo pipefail

repo="${GITHUB_REPOSITORY:?}"
workflow="e2e.yml"
tier="${E2E_TIER:-all}"
started="$(date -u +%Y-%m-%dT%H:%M:%SZ)"

gh api -X POST "repos/$repo/actions/workflows/$workflow/dispatches" \
  -f ref=dev -f "inputs[tier]=$tier" -f "inputs[base_url]=https://dev.houseofmornii.com" >/dev/null
echo "Dispatched $workflow on dev (tier $tier) at $started"

run_id=""
for _ in $(seq 1 30); do
  sleep 10
  run_id="$(gh api "repos/$repo/actions/workflows/$workflow/runs?branch=dev&event=workflow_dispatch&per_page=20" \
    --jq "[.workflow_runs[] | select(.created_at >= \"$started\")] | sort_by(.created_at) | first | .id // empty")"
  [ -n "$run_id" ] && break
done
if [ -z "$run_id" ]; then
  echo "::error::The dispatched $workflow run on dev did not appear within 5 minutes"
  exit 1
fi
url="https://github.com/$repo/actions/runs/$run_id"
echo "Waiting for $url"

while :; do
  state="$(gh api "repos/$repo/actions/runs/$run_id" --jq '"\(.status) \(.conclusion // "")"')"
  [ "${state%% *}" = "completed" ] && break
  sleep 30
done

conclusion="${state#* }"
if [ "$conclusion" != "success" ]; then
  echo "::error::The weekly end-to-end run on dev ended '$conclusion': $url"
  exit 1
fi
echo "The weekly end-to-end run on dev passed: $url"
