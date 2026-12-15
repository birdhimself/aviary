---
name: ship-issue
description: Takes an issue through the whole pipeline in Claude Code, Codex, Antigravity CLI or OpenCode. It implements the issue with implement-issue, has each resulting pull request reviewed by a fresh agent that never saw the implementation, applies the findings with apply-review-findings, asks the user about held findings in one round, and brings each pull request to ready with finish-pr. Ends at ready pull requests, never merged. Use when asked to ship, fully deliver, or implement and review an issue end to end. Do not use for implementing without a review (use `implement-issue`), for shipping several issues at once, for answering review threads (use `resolve-review-threads`), for reviewing an existing pull request on its own, or for merging.
argument-hint: "<issue>"
---

# Ship an issue

Implement an issue, have every pull request reviewed by an agent that never
saw the implementation happen, fold the fixes in, and end with ready pull
requests. What is left for the user is testing the change and merging it.

This skill needs an agent that can spawn a subagent with a fresh context:
Claude Code, Codex, Antigravity CLI or OpenCode. In another agent, say so
before implementing anything, and offer the `implement-issue` skill
followed by the `finish-pr` skill instead. When a fresh reviewer turns out
to be unavailable later, report the blocker and keep any pull requests as
drafts.

## Contract

- **Input:** an issue as `#456`, `456` or its URL.
- **Output:** the issue's pull requests, reviewed, with the accepted fixes
  folded in, ready with green checks; and a report.
- **Never:** review the implementation yourself in place of a fresh
  reviewer; decide a held finding for the user; mark a pull request ready
  while a held finding on it is undecided; merge.

## 0. Read the policy

If `.agents/policy/ship-issue.md` exists, read it first. It holds what this
repository adds, such as the command that prepares an agent's worktree
(installing dependencies, picking ports) and services that must run.

## 1. Implement

Use the `implement-issue` skill with the issue and follow it completely:
it reads the thread, asks every question up front, gets the split approved,
implements, validates and opens draft pull requests. All of its stop
conditions apply here. It decides on its own whether the issue needs an
approved plan first; let it.

Do not review your own work beyond its validation: the review belongs to
the next step precisely because you wrote the code.

## 2. Review each pull request independently

For each pull request, bottom of a stack first, spawn a fresh reviewer
with `references/reviewer-prompt.md` as its whole prompt. Fill it in with
the repository's path, the pull request number, its head commit, its
actual base branch (the branch below it in a stack) and the other fields
used by the instructions for your agent:

- **Claude Code:** the Agent tool with `subagent_type: "general-purpose"`
  and `isolation: "worktree"`, with the prompt's Claude Code parts. The
  reviewer runs `/code-review`.
- **Codex:** Read the current `Head commit` and `Base` with
  `.starling/bin/forge pr view <pr>` for each review. Fetch just that base
  with `git fetch origin "refs/heads/$base"` and resolve `FETCH_HEAD` to
  its commit SHA. Create a detached worktree at the exact pull request head:

  ```sh
  wt=$(mktemp -d "${TMPDIR:-/tmp}/review.XXXXXX") && git worktree add --detach "$wt" <head commit>
  ```

  Run any policy setup yourself inside that worktree. Check that its HEAD
  still matches the pull request head and that tracked files are clean.
  Spawn a fresh reviewer with the Codex prompt, passing the worktree and
  resolved base SHA. Explicitly exclude the parent conversation
  (`fork_turns: "none"`, or `fork_context: false` on tools with that
  parameter). The reviewer uses `$review-agent` and returns findings.
  Wait for the report. Once the reviewer has stopped, close the agent and
  remove its worktree with `git worktree remove --force "$wt"`, including
  on a failed review.

- **Antigravity CLI:** first create the reviewer's worktree yourself:

  ```sh
  wt=$(mktemp -d "${TMPDIR:-/tmp}/review.XXXXXX") && git worktree add --detach "$wt" <head commit>
  ```

  Spawn the reviewer with `invoke_subagent`, with the prompt's
  Antigravity CLI parts and `$wt` as its worktree, and wait for its
  report. Antigravity CLI has no `/code-review`, so the prompt gives the
  reviewer the review to do itself. Once its findings are applied, remove
  the worktree: `git worktree remove --force "$wt"`.

- **OpenCode:** first create the reviewer's worktree inside the repository,
  so that its file tools can reach it, and keep it out of the primary
  checkout's `git status`, where `git add` would stage it as an embedded
  repository:

  ```sh
  wt="$(git rev-parse --show-toplevel)/.opencode/worktrees/review-<pr>" &&
    exclude=$(git rev-parse --git-path info/exclude) &&
    mkdir -p "$(dirname "$exclude")" "$(dirname "$wt")" &&
    { grep -qsx '/.opencode/worktrees/' "$exclude" ||
      echo /.opencode/worktrees/ >>"$exclude"; } &&
    git worktree add --detach "$wt" <head commit>
  ```

  Spawn the reviewer with the `subagent` tool and the `general` agent, with
  the prompt's OpenCode parts and `$wt` as its worktree, and wait for its
  report. OpenCode has no `/code-review`, so the prompt gives the reviewer
  the review to do itself. Once its findings are applied, remove the
  worktree: `git worktree remove --force "$wt"`.

Pass nothing else: no notes on how the change was made, and no assessment
of your own. Never reuse a reviewer for a second pull request.

Then use the `apply-review-findings` skill with the pull request, the
reviewer's findings and its patch, if supplied. It checks each finding
against the code, sorts it into apply, drop or hold, folds the applied fixes
into their commits and pushes. In a stack, review the next pull request
only after the one below is amended and synced: the amend changes what the
next reviewer must see.

If the reviewer or review capability is unavailable, report the blocker
and leave the pull requests as drafts.

## 3. Ask about held findings

Collect the held findings of every review. If there are any, put them to
the user in one round: for each, the finding, the proposed fix, and the
case for and against. Report applied and dropped findings without asking.

Apply the fixes the user accepts with the `apply-review-findings` skill,
handing them over as already sorted to apply.

## 4. Bring each pull request to ready

Bottom of a stack first, use the `finish-pr` skill on each pull request
with no undecided finding. It waits for CI, marks the pull request ready,
and fixes one failure before reporting. A failure in an accepted review fix
is your bug to fix in this run, not a reason for another review round.

## 5. Report

In stack order, bottom first:

- each pull request's URL, its CI state, and which one closes the issue;
- the review outcome: findings applied, dropped and why, held and what the
  user decided, or a clean review;
- the validation run and its results;
- anything left out, with the reason, and proposed follow-up issues;
  create them only when the user asks, with the `triage-issue` skill.

Do not merge: merging is the user's call, after their own test.

## Stop conditions

- Everything `implement-issue` stops for.
- The reviewer cannot run in a fresh context, cannot access its worktree
  or target, or cannot use the required review skill or command → report
  it; the pull requests stay drafts.
- A held finding is undecided → that pull request stays a draft.
- CI stays red after one fix → report it with the output.
