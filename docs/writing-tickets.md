# Writing tickets

Every GitHub issue in this repo follows one shape, whether it's new work or backfilled for something already shipped.

## Structure

```markdown
## What
- Concrete, specific bullet points of what to build.

## Why
One short paragraph of rationale: the constraint, motivation, or decision behind it.
```

Nothing else. No extra sections, no changelog, no commit references.

## Voice: always prospective

Write every ticket as if it were opened *before* the work started — imperative form ("Add X", "Migrate to Y", "Build Z"), describing what should exist and why.

This applies even to tickets backfilled for work that's already shipped. Do not narrate implementation history: no past tense ("Added X, then fixed a bug that blocked it"), no mention of bugs hit along the way, no "Shipped in `<commit>`" footer. That belongs in commit messages, not the ticket.

Don't tag or label these as "retro" or "[Retro]" — a backfilled ticket for finished work should be indistinguishable in style from one written up front. If the work is done, just close the issue (`state_reason: completed`); the closed state carries that information, not the wording.

## Labels

One topic label (`seo`, `security`, `analytics`, `tooling`, `cms`, etc.) plus `enhancement`. Add new topic labels freely — GitHub creates them on first use.

## How to create one

There is no local ticket file — no `docs/kanban.md`, no board markdown. Tracking is GitHub Issues themselves, in this repo (`nikolaitheien/sandra-portfolio`). `gh` CLI is not installed in this environment; use the GitHub MCP server instead:

1. Check for an existing issue on the same topic first (`mcp__github__list_issues` or `search_issues`) — don't create a duplicate.
2. Create or edit with `mcp__github__issue_write`:
   - `method: "create"` for a new ticket, `"update"` (with `issue_number`) to fix one up.
   - `title`, `body` (the What/Why markdown above), `labels`. Passing `labels` replaces the full label set, it doesn't merge with what's already there.
   - For a backfilled ticket documenting finished work, also pass `state: "closed"` and `state_reason: "completed"`.
3. There is no Kanban board (GitHub Projects v2) wired up, and creating or adding issues to one isn't reachable through the current MCP tools — that step is manual, in the GitHub web UI (repo → **Projects** → **New project** → **Board**), if/when a board is wanted.
