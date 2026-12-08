#!/usr/bin/env bash
set -euo pipefail

if [[ "$GITHUB_EVENT_NAME" == workflow_dispatch ]]; then
  echo 'render=true' >> "$GITHUB_OUTPUT"
  exit 0
fi

last_checked=$(gh api --method GET "repos/$GITHUB_REPOSITORY/actions/workflows/screenshots.yml/runs" \
  -f branch=main -f event=schedule -f status=success -F per_page=1 \
  --jq '.workflow_runs[0].head_sha // empty')
if [[ -z "$last_checked" ]]; then
  last_checked=$(git rev-list --first-parent --max-count=1 --before='24 hours ago' HEAD)
fi
if [[ -n "$last_checked" ]] && ! git merge-base --is-ancestor "$last_checked" HEAD; then
  echo "The previous screenshot check did not run on an ancestor of main." >&2
  exit 1
fi

# Only published dashboard and sample-data sources qualify for the render.
if [[ -n "$last_checked" ]] &&
    git diff --quiet "$last_checked" HEAD -- index.html css/ js/ ':(exclude)js/version.js' \
      app.js styles.css translations.js example-data.js; then
  echo "No published dashboard source changes since the previous check."
  echo 'render=false' >> "$GITHUB_OUTPUT"
else
  echo 'render=true' >> "$GITHUB_OUTPUT"
fi
