#!/usr/bin/env bash
set -euo pipefail

git fetch origin \
  refs/heads/main:refs/remotes/origin/main \
  refs/heads/develop:refs/remotes/origin/develop
main=$(git rev-parse origin/main)
develop=$(git rev-parse origin/develop)

# A queued run works from the current tips, including any interrupted preparation.
if git merge-base --is-ancestor "$develop" "$main"; then
  echo "Develop is already published."
  exit 0
fi

common=$(git merge-base "$main" "$develop")
version_path=js/version.js
release_files=(version.js "$version_path" example.html)
if ! git diff --quiet "$common" "$main" -- . ':(exclude)version.js' ':(exclude)js/version.js' ':(exclude)example.html'; then
  echo "Main contains source changes outside develop. Reconcile them before publishing." >&2
  exit 1
fi

git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
git switch --detach "$develop"

# Import the generated files and preserve the history of the previous release process.
if ! git diff --quiet "$common" "$main" -- "${release_files[@]}"; then
  git merge --no-ff --no-commit "$main"
fi

if ! git diff --quiet "$main" "$develop" -- . \
    ':(exclude)version.js' ':(exclude)js/version.js' ':(exclude)example.html' \
    ':(exclude)screenshots/dashboard.jpg' ':(exclude)screenshots/settings.jpg'; then
  python3 build.py version --base "$main"
else
  git show "$main:$version_path" > "$version_path"
fi
python3 build.py example
version=$(sed -nE 's/^export const version = "([0-9]+\.[0-9]+\.[0-9]+)";$/\1/p' "$version_path")
if [[ ! "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo "Cannot read the prepared version from $version_path." >&2
  exit 1
fi

git add "$version_path" example.html
if ! git diff --cached --quiet || git rev-parse --verify -q MERGE_HEAD >/dev/null; then
  git commit -m "Prepare v$version"
  git push origin HEAD:refs/heads/develop
fi
prepared=$(git rev-parse HEAD)
tree=$(git rev-parse 'HEAD^{tree}')

# The merge commit records both histories and takes its tree directly from develop.
published=$(git commit-tree "$tree" -p "$main" -p "$prepared" -m "Publish v$version")
git push origin "$published:refs/heads/main"
printf 'Published %s from %s (tree %s)\n' "$published" "$prepared" "$tree"
