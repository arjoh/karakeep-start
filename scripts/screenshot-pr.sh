#!/usr/bin/env bash
set -euo pipefail

output=$1
if [[ ! -f "$output/dashboard.jpg" && ! -f "$output/settings.jpg" ]]; then
  echo "No meaningful screenshot changes."
  exit 0
fi

branch=automation/readme-screenshots
main=$(git rev-parse HEAD)
develop=$(git rev-parse origin/develop)
if [[ "$(git ls-remote origin refs/heads/main | cut -f1)" != "$main" ||
      "$(git ls-remote origin refs/heads/develop | cut -f1)" != "$develop" ]]; then
  echo "The screenshot inputs moved during rendering. Retry with current inputs." >&2
  exit 1
fi

git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
git switch --detach "$develop"
previous=
if [[ -f "$2/commit" ]]; then
  read -r previous < "$2/commit"
fi
if [[ "$(git ls-remote origin "refs/heads/$branch" | cut -f1)" != "$previous" ]]; then
  echo "The automation branch moved during rendering. Retry with current inputs." >&2
  exit 1
fi
if [[ -n "$previous" ]]; then
  if ! git diff --quiet "$develop...$previous" -- . \
      ':(exclude)screenshots/dashboard.jpg' ':(exclude)screenshots/settings.jpg'; then
    echo "The automation branch has changes outside the two screenshots." >&2
    exit 1
  fi
fi
for name in dashboard.jpg settings.jpg; do
  if [[ -f "$output/$name" ]]; then
    cp "$output/$name" "screenshots/$name"
    git add "screenshots/$name"
  fi
done

tree=$(git write-tree)
if [[ -z "$previous" || "$tree" != "$(git rev-parse "$previous^{tree}")" ]] ||
    ! git merge-base --is-ancestor "$develop" "$previous"; then
  parents=(-p "$develop")
  if [[ -n "$previous" ]] && ! git merge-base --is-ancestor "$previous" "$develop"; then
    parents+=(-p "$previous")
  fi
  commit=$(git commit-tree "$tree" "${parents[@]}" -m "Refresh README screenshots")
  gh auth setup-git
  git push origin "$commit:refs/heads/$branch"
fi

existing=$(gh pr list --base develop --head "$branch" --state open --json url --jq '.[0].url // empty')
if [[ -n "$existing" ]]; then
  echo "Screenshot pull request: $existing"
else
  gh pr create --base develop --head "$branch" --title "Refresh README screenshots" \
    --body "The published offline demo has a visual change. This pull request updates the affected README JPEGs for review."
fi
