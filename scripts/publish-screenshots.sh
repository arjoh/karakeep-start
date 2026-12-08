#!/usr/bin/env bash
set -euo pipefail

output=$1
if [[ ! -f "$output/dashboard.jpg" && ! -f "$output/settings.jpg" ]]; then
  echo "No meaningful screenshot changes."
  exit 0
fi

main=$(git rev-parse HEAD)
git fetch origin \
  refs/heads/main:refs/remotes/origin/main \
  refs/heads/develop:refs/remotes/origin/develop
develop=$(git rev-parse origin/develop)
if [[ "$(git rev-parse origin/main)" != "$main" ]] ||
    ! git merge-base --is-ancestor "$develop" "$main" ||
    ! git diff --quiet "$develop" "$main"; then
  echo "The published demo is no longer current or develop has unpublished changes. Run again after publication." >&2
  exit 1
fi

git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
git switch --detach "$develop"
for name in dashboard.jpg settings.jpg; do
  if [[ -f "$output/$name" ]]; then
    cp "$output/$name" "screenshots/$name"
    git add "screenshots/$name"
  fi
done
if git diff --cached --quiet; then
  echo "README screenshots are already current."
  exit 0
fi

version=$(sed -nE 's/^export const version = "([0-9]+\.[0-9]+\.[0-9]+)";$/\1/p' js/version.js)
if [[ ! "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo "Cannot read the published version from js/version.js." >&2
  exit 1
fi

git commit -m "Refresh README screenshots"
prepared=$(git rev-parse HEAD)
tree=$(git rev-parse 'HEAD^{tree}')
published=$(git commit-tree "$tree" -p "$main" -p "$prepared" -m "Publish v$version")

gh auth setup-git
git push --atomic origin "$prepared:refs/heads/develop" "$published:refs/heads/main"
printf 'Published README screenshots in %s (tree %s)\n' "$published" "$tree"
