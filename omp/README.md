# omp-pstack

## What this is

Upstream [pstack](https://github.com/cursor/plugins/tree/main/pstack) plus an adapter that runs it natively in OMP (oh-my-pi). Skills keep upstream's Cursor wording. `omp/adapter.md` maps every Cursor name to its OMP equivalent, and the build adds a line to each skill and upstream agent that points at it.

Never edit an upstream file on `main`. Every OMP file lives under `omp/`, so merging upstream never conflicts.

## Layout

- `upstream` branch: `git subtree split --prefix=pstack` of `cursor/plugins`. Only `omp/sync.sh` moves it.
- `main` branch: `upstream` merged with the `omp/` overlay.
- `omp/adapter.md`: the Cursor-to-OMP map. The build copies it to `omp/dist/docs/harness/omp.md`.
- `omp/agents/`: `pstack-worker` and `pstack-explorer`, the OMP agents pstack spawns in place of Cursor's `generalPurpose` and read-only subagents.
- `omp/skills/`: files overlaid onto upstream skills, plus OMP-only skills upstream lacks (`dispatch`, which sends a prompt to a new omp block in Tern; `council`, which has several agents debate an idea in rounds until they all accept one conclusion; `panel`, which asks several models the same question and reports where they agree and differ; `memo`, where one model writes a recommendation, a second model critiques it, and the first revises; and `prompt-check`, which checks a prompt for the five things a useful prompt carries, asks about the gaps that matter for the task, and rewrites it). It may add files but never replace one.
- `omp/build.mjs`: checks, renders, and links the tree.
- `omp/dist/`: the rendered tree. It is gitignored and rebuilt from scratch on every build, so never edit it.

## Install

```sh
node omp/build.mjs --link
```

This renders `omp/dist/` and symlinks each skill into `~/.agents/skills/` and each agent into `~/.omp/agent/agents/`. Re-running it re-points its own links and removes links for skills that no longer exist. It never touches a file or a link that points elsewhere, and prints `skip` and exits 1 when one is in the way.

## Configure models

Run `/skill:setup-pstack` in an OMP session. It writes `~/.omp/agent/pstack-models.md`, one line per role, each value an OMP selector such as `anthropic/claude-opus-5-5:xhigh`, or `inherit-parent` to run the role on the parent's model. Skills read that file and pass the selector as the `task` item's `model`.

The skill then runs `skills/setup-pstack/scripts/omp-models.mjs`, which:

- checks every selector and effort against `omp models --json`;
- turns on `task.perCallModel`, without which OMP drops a per-call `model`;
- adds a `modelRoles.pstack-<n>` role for each model that no chat role routes to yet, because OMP accepts a per-call model only when the configuration already routes to it.

pstack spawns only `poteto-agent`, `comment-sicko`, `pstack-worker`, and `pstack-explorer`. None of the four may have a `task.agentModelOverrides` entry: an override rejects a per-call `model`. The script warns when one exists.

## Update

```sh
omp/sync.sh
```

On a clean `main`, it fetches `cursor/plugins` into `~/.cache/omp-pstack/cursor-plugins` (override with `PSTACK_UPSTREAM_CACHE`), advances `upstream` to the new subtree split, merges it into `main`, rebuilds, and relinks. A merge conflict stops it before the build.

## When the build fails

`FAIL OMP adapter has no row for <name> (docs/harness/claude-code.md)` means upstream started using a Cursor name. Upstream's CI already requires a row for it in `docs/harness/claude-code.md`. Add a row with the same left cell, verbatim, to the matching table in `omp/adapter.md`, give its OMP equivalent, commit, and rerun `node omp/build.mjs --link`.

The build also fails when a skill's frontmatter `name` differs from its folder name, or when a file in `omp/skills/` would replace an upstream file.

## Using it

Start each task with `/skill:poteto-mode`. Every pstack skill runs as `/skill:<name>`, and `/skill:poteto-help` explains the catalog.

## Asking several models

Three OMP-only skills put more than one model on a question. Pick by what you need back.

| Skill | Use when | You get | Cost |
| --- | --- | --- | --- |
| `/skill:panel <question>` | You want a range of views, or to see where models disagree. | Each model's independent answer, then what they agree on, where they differ (quoted), and points only one raised. No ranking or blending. | One reply per model. Astra and Fable always answer; name more to add them. |
| `/skill:memo <question>` | You want one recommendation you can act on, tested by a critic. | A memo from one model, steelmanned and attacked by a model from another vendor, then revised, with the critic's unresolved points quoted. Add `cross` to run both pairings and get a comparison and merge of the two memos. | Three replies; about twice that with `cross`. Author and critic alternate between Fable and Astra; set either with `author <model>` or `critic <model>`. |
| `/skill:council <question>` | A costly decision where you want independent positions argued against each other, and to know whether every seat endorses one exact text. | Rounds of rebuttal, a challenge, and a ballot: a conclusion every seat accepted, or no consensus with the dissent quoted. You answer questions along the way. | The highest. Its first two runs cost $4.89 and $8.81 in seat tokens and took 15–25 minutes. |

Start with a panel when you are still exploring, use a memo once you have a direction to test, and save council for decisions where agreement on wording matters. Panel and memo can start from plain requests such as "ask fable and astra for their input"; council starts only from `/skill:council`.
