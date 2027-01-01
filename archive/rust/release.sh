#!/usr/bin/env bash
# Cut a release: bump the workspace version to today's date, commit,
# tag, and push. Nobody has to remember the bump — this script does it,
# the app's BUILD_DATE derives from the version, and CI refuses to
# publish a tag that does not match the version.
#
# Usage: commit your changes first (clean tree, branch rust), then
#   ./release.sh
set -euo pipefail
cd "$(dirname "$0")"

branch=$(git branch --show-current)
[ "$branch" = "rust" ] || { echo "On branch '$branch', expected 'rust'"; exit 1; }
[ -z "$(git status --porcelain)" ] || { echo "Working tree not clean — commit first"; exit 1; }

today=$(date +%Y.%m.%d)
current=$(grep -m1 '^version = ' archive/rust/Cargo.toml | cut -d'"' -f2)
if [ "$current" != "$today" ]; then
  python3 - "$today" <<'PY'
import re, sys
path = "archive/rust/Cargo.toml"
text = open(path).read()
text = re.sub(r'^version = "[^"]*"', f'version = "{sys.argv[1]}"', text, count=1, flags=re.M)
open(path, "w").write(text)
PY
  (cd rust && cargo update -w --offline 2>/dev/null || cargo update -w)
  git add archive/rust/Cargo.toml archive/rust/Cargo.lock
  git commit -m "Release $today"
  echo "Version bumped $current -> $today"
else
  echo "Version already $today"
fi

git tag "$today"
git push origin rust "$today"
echo "Tagged $today — CI will build and publish the release."
