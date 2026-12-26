#!/bin/bash
# Says what a workflow has to run, as two outputs: "tests" and "deploy", true or false.
#
# - Only documentation changed: neither. The app that is live stays the same.
# - A push to master with exactly the code that a pull request was tested with: only the deploy.
# - Anything else, or a question that GitHub doesn't answer: both.
#
# WORKFLOWS: the workflows that must have passed on the pull request.
# OTHER_REPO: the repository they were tested with, if any. A change there means testing again.
set -uo pipefail

answer() {
  echo "$3"
  printf 'tests=%s\ndeploy=%s\n' "$1" "$2" >> "$GITHUB_OUTPUT"
  exit 0
}
run_all() { answer true true "Everything runs: $1"; }

is_documentation() {
  [ -n "$1" ] && ! grep -qvE '^((docs|\.claude)/.*|[^/]+\.md)$' <<< "$1"
}

# A renamed file counts with both its names
NAMES='.[] | .filename, (.previous_filename // empty)'

if [ "$EVENT" = pull_request ]; then
  files=$(gh api "repos/$REPO/pulls/$PR_NUMBER/files" --paginate --jq "$NAMES") ||
    run_all "can't read the pull request's files"
  is_documentation "$files" && answer false false "Only documentation changed"
  run_all "the pull request changes more than documentation"
fi

[ "$EVENT" = push ] || run_all "started by $EVENT"

# GitHub gives 300 files at most: more than that isn't only documentation
files=$(gh api "repos/$REPO/compare/$BEFORE...$SHA" --jq ".files | if length < 300 then $NAMES else \"too many\" end") ||
  run_all "can't read what was pushed"
is_documentation "$files" && answer false false "Only documentation changed"

head=$(gh api "repos/$REPO/commits/$SHA/pulls" \
  --jq 'map(select(.merged_at != null and .base.ref == "master"))[0].head.sha // empty') ||
  run_all "can't read the pull request"
[ -n "$head" ] || run_all "this didn't come from a pull request"

# The pull request had everything that was on master, and the result is the same to the last file.
# So the merge that its checks tested was this code.
behind=$(gh api "repos/$REPO/compare/$BEFORE...$head" --jq .behind_by) ||
  run_all "can't compare with master"
[ "$behind" = 0 ] || run_all "master had moved since the pull request"
pushed_tree=$(gh api "repos/$REPO/git/commits/$SHA" --jq .tree.sha) || run_all "can't read the commit"
tested_tree=$(gh api "repos/$REPO/git/commits/$head" --jq .tree.sha) || run_all "can't read the commit"
[ "$pushed_tree" = "$tested_tree" ] || run_all "the code isn't the pull request's"

for workflow in $WORKFLOWS; do
  run=$(gh api "repos/$REPO/actions/workflows/$workflow/runs?head_sha=$head&event=pull_request&per_page=1" \
    --jq '.workflow_runs[0] // empty | "\(.conclusion) \(.run_started_at)"') ||
    run_all "can't read the checks of the pull request"
  read -r conclusion started_at <<< "$run"
  [ "${conclusion:-}" = success ] || run_all "$workflow hasn't passed on the pull request"
  if [ -n "${OTHER_REPO:-}" ]; then
    changed_at=$(gh api "repos/$OTHER_REPO/commits/master" --jq .commit.committer.date) ||
      run_all "can't read $OTHER_REPO"
    # Dates such as 2026-01-31T12:00:00Z are in order as texts
    [[ "$changed_at" < "$started_at" ]] || run_all "$OTHER_REPO has changed since the pull request"
  fi
done

answer false true "The pull request was tested with exactly this code: ${head:0:7}"
