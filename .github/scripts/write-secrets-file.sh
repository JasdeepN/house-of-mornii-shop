#!/usr/bin/env bash
# Writes Worker secrets to $RUNNER_TEMP/<name>.json for `wrangler deploy
# --secrets-file`, and sets the step output `args` to that flag.
#
#   SECRET_NAMES="SHOPIFY_CLIENT_ID SHOPIFY_CLIENT_SECRET" write-secrets-file.sh automation-secrets
#
# Each name in SECRET_NAMES is read from the environment variable of the same
# name. If any is empty it writes nothing, warns, and leaves `args` empty: the
# deploy then keeps the secrets the Worker already has (wrangler preserves
# secrets missing from the file, too).
#
# Needs: SECRET_NAMES, RUNNER_TEMP, GITHUB_OUTPUT, jq.
set -euo pipefail

name="${1:?usage: write-secrets-file.sh <name>}"
file="$RUNNER_TEMP/$name.json"

missing=""
for secret in $SECRET_NAMES; do
  [ -n "${!secret:-}" ] || missing="$missing $secret"
done
if [ -n "$missing" ]; then
  echo "::warning::$name: not set in this GitHub environment:$missing. The Worker keeps the secrets it already has."
  echo "args=" >> "$GITHUB_OUTPUT"
  exit 0
fi

umask 077
jq -n --arg names "$SECRET_NAMES" \
  '$names | split(" ") | map(select(length > 0) | {key: ., value: env[.]}) | from_entries' > "$file"
echo "args=--secrets-file $file" >> "$GITHUB_OUTPUT"
