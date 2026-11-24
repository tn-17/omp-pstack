# pstack in OMP

pstack skills use Cursor names. In OMP (oh-my-pi), read this file once per session, then map each Cursor name in a skill with the tables below. `<pstack>` means the folder that holds `skills/` and `docs/`, which is the folder two levels above this file. If a Cursor field has no row, drop it and say so. Never pass a field or value the tool schema rejects. The live tool schema is the authority: an optional `task` field such as `model`, `effort`, or `isolated` exists only when its setting is on.

## Tools

| Cursor | OMP |
| --- | --- |
| `Task` | `task`. One call is a batch: shared background goes in `context`, and each subagent is one item in `tasks[]` with `name` (CamelCase, unique, at most 32 characters), `agent`, `task` (the standalone brief), and `solutionSpace` (how open the problem is, never naming sibling items). "Spawn all N in one message" means one `task` call with N items. |
| `AskQuestion` | `ask`, with one question per `name` and the options as radio or checkbox choices. It exists only in interactive sessions. In print mode and in subagents it is absent, so ask in plain text, or decide and say what you chose. |
| Open a todolist, or copy steps into the todolist tool | `todo` with `op: "init"` and one item per step, then `start` and `done` as you go. Subagents have no `todo`, so they keep the list in their report. |
| Run another pstack skill (`/name` or "the **name** skill") | `read skill://<name>` and follow it. A file inside a skill is `skill://<name>/<path>`, such as `skill://poteto-mode/playbooks/feature.md`. Skills marked `disable-model-invocation` are hidden from the skill list but still load this way. When you tell the user to type it, write `/skill:<name>`. |
| `Grep`, `Glob` | `grep`, `glob`. Use `lsp` for definitions and references when a language server is available. |

## Subagent fields

pstack ships three OMP agents for its subagents. None of them has a frontmatter `model`, so a per-call `model` routes them and an omitted `model` runs them on the parent's model. Never spawn the bundled `task`, `scout`, or `sonic` agents for a pstack role that names a model: an operator `task.agentModelOverrides` entry on them rejects a per-call `model`.

| Cursor | OMP |
| --- | --- |
| `subagent_type: generalPurpose` | `agent: "pstack-worker"` |
| `poteto-agent`, `comment-sicko` | `agent: "poteto-agent"`, `agent: "comment-sicko"` |
| The `model:` line in `poteto-agent`'s file | OMP's copy has no `model:` line. Pass the role's model as the item's `model` per the Models table. Omitted, the agent runs on the parent's model. |
| `readonly: true` | `agent: "pstack-explorer"`. Its tools are read-only (`read`, `grep`, `glob`, `find`, `ast_grep`, `web_search`), so the brief needs no "do not edit" line. |
| `readonly: false` | `agent: "pstack-worker"`, or `poteto-agent` where the skill names it. Both keep the session's MCP tools. |
| `environment: "cloud"` | Its own isolated copy. When the `task` schema shows `isolated`, set `isolated: true` and read the patch or branch OMP reports. Otherwise open an ovnfs checkout for the worker with `ovnfs new --name <name>`, or the copy the operator's `RULES.md` names, and give its path, branch, and base SHA in the brief. Never run plain `git worktree add`. |
| `environment: "local"` | Omit. The worker runs on this machine in the session's working directory. |
| `cloud_base_branch: <b>` | Tell the worker to check out `<b>` in its copy first and record the SHA it started from. |
| `run_in_background: true` | Omit. `task` runs in the background and delivers each result when it finishes. Call `wait` only when nothing else can proceed. Never poll. |
| `resume` | `write agent://<id>` with the follow-up. It reaches a live agent and revives a parked one in the same session, with its context and checkout intact. Read its full result at `agent://<id>` and its transcript at `history://<id>`. Cancel one with an empty `write` to `proc://<id>/kill`. |
| `file_attachments` | List the paths in the brief. Put a large payload in `local://<name>.md`, which parent and children share, and name that path. |

## Models

OMP routes a subagent's model per call through the item's `model` field, `provider/model-id[:level]`, such as `anthropic/claude-opus-5-5:xhigh`. The level suffix is the reasoning effort. When you pass `model`, omit `effort`. `/skill:setup-pstack` turns `task.perCallModel` on and grants the models the roles use. If the `task` schema has no `model` field, per-call routing is off: omit `model`, run the role on the parent's model, and say so once.

| Cursor | OMP |
| --- | --- |
| `claude-<family>-<version>-<effort>[-fast]`, such as `claude-opus-5-5-xhigh` | `anthropic/claude-<family>-<version>:<effort>`, such as `anthropic/claude-opus-5-5:xhigh`. Drop `-fast`. A role line from `/skill:setup-pstack` already holds the OMP selector, so pass it as written. |
| A `gemini-*` or other non-Claude slug | The catalog selector for that model, such as `google/<id>:<effort>`. Find it with `omp models find <id>`. When the catalog has no match, omit `model` so the agent runs on the parent's model, and say so. |
| `auto` or `inherit-parent` | Omit `model`. The agent runs on the parent's model. |
| The `pstack-models.mdc` rule, `~/.cursor/rules/pstack-models.mdc` | `~/.omp/agent/pstack-models.md`. OMP does not load it into context, so read it once per session before the first spawn that needs a role line. If the file or the role's line is missing, map the skill's default slug with the rows above. |
| A role value `<model> <effort>`, such as `opus high` | Not used in OMP. Role values are selectors, `provider/model-id:<effort>`. |

Vendor and family checks use the model id, not the provider: `claude-fable-*` is the Fable family, any other `claude-*` is Claude, `gemini-*` is Gemini, and any other id's family is its text before the first hyphen. Fable counts as Claude for a vendor check. A result's resolved-model badge, or its `history://<id>` transcript, shows the model that actually ran. Claim that two seats ran on different models only from that.

## setup-pstack

OMP does not load `~/.omp/agent/pstack-models.md` into sessions. Skills read it on demand. Follow `setup-pstack`'s steps with these changes:

- Detect. Run `omp models --json`. Each chat model's `selector` is a detected model, and its `thinking` list holds the efforts it accepts. Write a real model as `<selector>:<effort>`, such as `anthropic/claude-opus-5-5:xhigh`. The effort is the token after the last colon, so the budget step works as written. `inherit-parent` and `auto` stay valid.
- Defaults. Map each default slug with the Models table: `claude-opus-5-5-xhigh-fast` is `anthropic/claude-opus-5-5:xhigh`, `claude-opus-5-5-high-fast` is `anthropic/claude-opus-5-5:high`, and `claude-fable-5-2-high` is `anthropic/claude-fable-5-2:high`. For `gemini-4-neon-xhigh`, use the newest detected Gemini model at `xhigh`, or `inherit-parent` when none is detected, and say which.
- Ask. Use `ask` for the budget and for the role changes.
- Write. Write `~/.omp/agent/pstack-models.md` with no frontmatter: the comment lines, the `# defaults` line, the `# budget` line, and one line per role from step 5. Change the `inherit-parent` comment to say: omit `model` so the role runs on the parent's model. Overwrite the whole file.
- Apply. Run `node <pstack>/skills/setup-pstack/scripts/omp-models.mjs`. It checks every selector in the file against the catalog, turns `task.perCallModel` on, adds a `pstack-<n>` model role for each model no chat role routes to yet, so OMP accepts it as a per-call model, and warns when an operator override on a pstack agent would reject a per-call model. Read its output to the user. Add `--dry-run` to preview. It writes `~/.omp/agent/config.yml` through `omp config set`, so a running session picks up the change on its next spawn.
- Confirm. The rule applies to the next spawn, not only to new sessions.

## Paths

| Cursor | OMP |
| --- | --- |
| `.cursor/skills/`, `~/.cursor/skills/` | Project skills live in `.omp/skills/`. User skills live in `~/.omp/agent/skills/`. OMP admits that folder first, so a skill there keeps the bare name, and a same-named pstack skill stays reachable under a namespaced name. |
| `~/.cursor/plugins/`, `.cursor-plugin/plugin.json` | `<pstack>`, the generated tree of the omp-pstack repository. Its `skills/` are symlinked into `~/.agents/skills/` and its agents into `~/.omp/agent/agents/`. `<pstack>` is rebuilt on every update, so never edit a file under it. To change a pstack skill, copy its folder to `~/.omp/agent/skills/<name>/` or `.omp/skills/<name>/` and edit the copy. The copy keeps the bare name. |
| `.cursor/rules/*.mdc`, always-applied rules | `AGENTS.md` at the repository root or in `.omp/`, or `~/.omp/agent/AGENTS.md` for the user. OMP also reads `.cursor/rules/*.mdc` and honors `alwaysApply`. Subagents do not receive `AGENTS.md`, so a short rule every agent must follow goes in `.omp/RULES.md` or `~/.omp/agent/RULES.md`, which OMP keeps in every request. The model rule is the exception. See Models. |
| `https://github.com/cursor/plugins/blob/main/pstack/<path>` | `<pstack>/<path>` when that file exists. The tree ships the skills, the agents, `docs/guide/`, and `README.md`. Read the local copy and never fetch it. Give the user the URL when they need a link. |
| Transcripts in `~/.cursor/projects/<slug>/agent-transcripts/` | OMP sessions, read through the `archive` namespace in `eval`. `archive.sessions({ limit })` lists this project's sessions newest first, with `id`, `title`, `modified`, `recap`, and `file`. `archive.search(query, { limit })` finds sessions by what the user or assistant wrote. `archive.session(id)` returns one session's recaps and prompts. Each `file` is raw JSONL under `~/.omp/agent/sessions/`, one entry per line, holding the tool calls and output that search does not index. A subagent's transcript is `history://<id>`. The current session is the newest one. Read only this project's sessions unless asked: never pass `project: "*"` on your own. |

## Cursor names with an OMP equivalent

| Cursor | OMP |
| --- | --- |
| `Cursor's built-in create-skill` skill | Write `SKILL.md` yourself at the path the step names, mapped with the Paths table, with `name` equal to the folder name and a `description` that says when to use it. When the session has the `manage_skill` tool, it can create a skill in OMP's managed folder instead. |
| `/deslop` from the `cursor-team-kit` plugin | No OMP equivalent ships. Read the diff yourself and remove what slop adds: dead code, one-caller wrappers, defensive checks for states that cannot happen, narrating comments, and needless abstraction. Then go on. |
| `control-ui` from `cursor-team-kit` | The `browser` helpers in `eval` for a web UI, the `computer` helpers in `eval` for a native desktop app, and the `tui` tool command for a terminal UI. Prove the change on the real surface with a screenshot or the accessibility tree. |
| `control-cli` from `cursor-team-kit` | `bash` to run the CLI and read its output, or the `tui` tool command when it is interactive. |
| Cursor's `/loop` command | `/loop` is an OMP command the user types: it re-sends a prompt after every turn, bounded by a count, a duration, or `--until '<cmd>'`. An agent cannot start it. To wake on an event yourself, start a `bash` call with `async: true` and a `notify` pattern on the line that marks the event, or a one-shot watcher subagent. For a persistent objective, suggest the user's `/goal`. |
| A Cursor Project, a Project worker, or the Agents Window | `/vibe` makes this session a director of persistent background workers. Outside it, a coordinator session plus `task` subagents and `write agent://<id>` follow-ups gives the same shape. A "Project worker" is a `task` subagent. |
| Cursor's Plan Mode | OMP's `/plan` mode, which the user toggles. |
| A Custom Mode | No OMP equivalent. Start each new task with `/skill:poteto-mode`. |
| Cursor's built-in babysit skill | None in OMP, so a phrase such as "babysit this pr" needs no disambiguation. Use the **Babysit** playbook. |

## Cursor-only features

OMP has no Cursor Automations, Bugbot, Cursor cloud agents, or built-in PR tool. When a step needs one, put one line in your reply, `Skipped in OMP: <step>. <reason>.`, then go on to the next step. Do not stop, ask, or retry. When a later step needs what the skipped step made, such as a URL or a key, leave a placeholder and name it in the line.

| Cursor | OMP |
| --- | --- |
| Cursor Automations: routines, `update_state` routine calls, `api2.cursor.sh/automations` webhooks, routine wakes, and `SendToUser` secret requests | Skip with the line. |
| Bugbot | Bugbot comments on a GitHub PR are ordinary review threads, so triage them with the forge command that the step gives. Skip a step that starts, waits for, or configures Bugbot when the PR has no Bugbot check or comment. |
| Cursor cloud agents | `environment: "cloud"` maps to an isolated copy, as in Subagent fields. Skip a step that needs the cloud agent itself, such as its dashboard status or its own machine. |
| A built-in PR tool | Use the forge command that the step gives, such as `gh pr create`. Read a PR with `read pr://<number>` and its diff with `read pr://<number>/diff`. That is not a skip, so write no line. |
