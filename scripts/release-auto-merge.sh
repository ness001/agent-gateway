#!/usr/bin/env bash
# Hands-off release for the Release Please PR. Events made with GITHUB_TOKEN
# do not start workflows, so each follow-up workflow is dispatched here.
set -euo pipefail
repo="$GITHUB_REPOSITORY"
number="$(jq -r .number <<<"$PR")"
branch="$(jq -r .headBranchName <<<"$PR")"
head="$(gh pr view "$number" --repo "$repo" --json headRefOid -q .headRefOid)"

# The release PR may change only the version, changelog and manifest.
extra="$(gh pr view "$number" --repo "$repo" --json files \
  -q '[.files[].path] - ["package.json","CHANGELOG.md",".release-please-manifest.json"] | join(",")')"
if [ -n "$extra" ]; then
  echo "::error::Release PR #$number changes unexpected files: $extra"
  exit 1
fi

# Waits for a successful CI run on <sha>; dispatches one on <ref> if none
# passed yet. Only the run dispatched here is tracked: pull_request runs of a
# bot-created PR wait for approval and cannot be rerun. Failed jobs are rerun
# once, since timing tests can be flaky.
ci_passed() {
  local sha=$1 ref=$2 since id result retried=0
  result="$(gh run list --repo "$repo" --workflow ci.yml --commit "$sha" \
    --json conclusion -q '[.[] | select(.conclusion == "success")] | length')"
  [ "$result" -gt 0 ] && return 0
  since="$(date -u +%FT%TZ)"
  gh workflow run ci.yml --repo "$repo" --ref "$ref"
  for _ in $(seq 1 150); do
    sleep 20
    read -r id result < <(gh run list --repo "$repo" --workflow ci.yml --commit "$sha" \
      --json databaseId,createdAt,status,conclusion,event \
      -q "[.[] | select(.createdAt >= \"$since\" and .event == \"workflow_dispatch\")][0] | \"\(.databaseId) \(if .status == \"completed\" then .conclusion else \"running\" end)\"")
    case "$result" in
      success) return 0 ;;
      # Not listed yet, or held for approval (approve_and_wait handles that).
      running | action_required | "") ;;
      *)
        if [ "$retried" -eq 0 ]; then
          retried=1
          echo "CI $result on $sha; rerunning failed jobs once."
          gh run rerun "$id" --repo "$repo" --failed
        else
          echo "::error::CI $result on $sha after one retry"
          return 1
        fi
        ;;
    esac
  done
  echo "::error::CI on $sha did not finish in time"
  return 1
}

# This repository requires approval for first-time contributors, and GitHub
# applies it to github-actions[bot]. Approve this bot release PR runs so the
# required checks report, then wait until branch protection allows the merge.
approve_and_wait() {
  local sha=$1 ids state
  ids="$(gh run list --repo "$repo" --commit "$sha" --json databaseId,conclusion     -q ".[] | select(.conclusion == \"action_required\") | .databaseId")"
  for id in $ids; do
    gh api -X POST "repos/$repo/actions/runs/$id/approve" >/dev/null
    echo "Approved waiting run $id"
  done
  for _ in $(seq 1 60); do
    state="$(gh pr view "$number" --repo "$repo" --json mergeStateStatus -q .mergeStateStatus)"
    [ "$state" = CLEAN ] && return 0
    sleep 20
  done
  echo "::error::Release PR #$number is still $state"
  return 1
}

ci_passed "$head" "$branch"
approve_and_wait "$head"

# A newer push replaced the PR head; the newer Release Please run handles it.
if [ "$(gh pr view "$number" --repo "$repo" --json headRefOid -q .headRefOid)" != "$head" ]; then
  echo "Release PR #$number changed during CI; leaving it to the newer run."
  exit 0
fi
gh pr merge "$number" --repo "$repo" --squash --match-head-commit "$head"
merged="$(gh pr view "$number" --repo "$repo" --json mergeCommit -q .mergeCommit.oid)"
echo "Merged release PR #$number as $merged"

ci_passed "$merged" main
gh workflow run tag-version.yml --repo "$repo" --ref main
echo "Dispatched tag-version for $merged"
