#!/usr/bin/env bash
set -euo pipefail
version=$(node -p "require('./package.json').version")
[[ $version =~ ^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$ ]]
tag="v$version"
git fetch origin main --tags
git merge-base --is-ancestor "$GITHUB_SHA" origin/main
[[ $(git show origin/main:package.json | jq -r .version) == "$version" ]]
if git show-ref --verify --quiet "refs/tags/$tag"; then
  git diff --quiet "$tag" "$GITHUB_SHA" -- . ':(exclude)index.json' || { echo 'Bump the package version for changed release source'; exit 1; }
  git checkout --detach "$tag"
else
  if git cat-file -e origin/main:index.json 2>/dev/null; then
    previous=$(git show origin/main:index.json | jq -r '.plugins[0].versions[0].version // empty')
    if [[ -n $previous ]]; then
      [[ $previous != "$version" && $(printf '%s\n' "$previous" "$version" | sort -V | tail -1) == "$version" ]]
    fi
  fi
  git tag "$tag" "$GITHUB_SHA"
  git push origin "refs/tags/$tag"
fi
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
tarball=$(npm pack --ignore-scripts --json --pack-destination "$out" | jq -er '.[0].filename')
cd "$out"
cp "$tarball" coord-jc.tgz
if [[ $tarball != "coord-jc-$version.tgz" ]]; then cp "$tarball" "coord-jc-$version.tgz"; fi
assets=(coord-jc.tgz "coord-jc-$version.tgz")
sha256sum "${assets[@]}" > SHA256SUMS.txt
assets+=(SHA256SUMS.txt)
cd - >/dev/null
if ! gh release view "$tag" >/dev/null 2>&1; then
  gh release create "$tag" --verify-tag --draft --title "Coord-JC 插件 $tag" --generate-notes
fi
for asset in "${assets[@]}"; do
  present=$(gh release view "$tag" --json assets | jq -r --arg name "$asset" '.assets[] | select(.name==$name) | .name')
  if [[ -z $present ]]; then gh release upload "$tag" "$out/$asset"; fi
done
mkdir "$out/verify"
gh release download "$tag" --dir "$out/verify"
for asset in "${assets[@]}"; do cmp "$out/$asset" "$out/verify/$asset"; done
if [[ $(gh release view "$tag" --json isDraft --jq .isDraft) == true ]]; then gh release edit "$tag" --draft=false --latest; fi
git fetch origin main
git checkout --detach origin/main
[[ $(node -p "require('./package.json').version") == "$version" ]]
node scripts/generate-market-index.mjs "$tag"
git add index.json
if ! git diff --cached --quiet; then
  git -c user.name='github-actions[bot]' -c user.email='41898282+github-actions[bot]@users.noreply.github.com' commit -m "Publish DSH index for $tag"
  git push origin HEAD:main
fi
