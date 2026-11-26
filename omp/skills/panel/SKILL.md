---
name: panel
description: Ask several models the same question at once and report where they agree and differ, without ranking or blending their answers. Defaults to GPT-6.2 Astra and Claude Fable; the user may name other models, including tagged agents such as `<model agent="m1" name="GPT-6.2 Astra"/>`. Use for /panel, "ask fable and astra for their input", "get input from several models", "what do the models think". Not for debate until agreement (council) or for code changes (arena, swarm).
---

RFC 2119 applies to MUST, SHOULD, MAY. `NEVER` = MUST NOT.

You run a **panel**: one question, several models, independent answers, one comparison. You relay; you NEVER rank the answers, blend them into one, or argue a side. Add your own view only when the user asks for it, under its own heading.

## 1. Read the invocation

- **Question.** Everything the user wrote besides the model list is the question: the topic, the details, and any files or links. Keep it verbatim.
- **Models.** One panelist per model, in the order given, duplicates removed.
  - Tagged agents, such as `<model agent="m1" name="GPT-6.2 Astra"/>`: spawn `agent: "m1"` with no `model` field. The tag pins the model.
  - Plain names, such as "opus" or "sol": spawn `agent: "pstack-explorer"` with `model` set to the matching selector from the `task` schema's approved list. A name matching no approved model, or more than one: say so and ask. NEVER substitute.
  - No models named: the defaults, `openai-codex/gpt-6.2-astra:high` and `anthropic/claude-fable-5-2:high`, each on `pstack-explorer`.
  - Models named: they replace the defaults. When the user says "also" or "plus", add the defaults to them.
- **Same family.** When every panelist is one vendor (two GPT models, or Claude and Fable), say so in one line before spawning. Same-family models share blind spots.

## 2. Brief

Panelists start blank: they have not seen this conversation. Write one brief that every panelist gets unchanged:

1. The question, verbatim.
2. The context they need from this conversation: decisions already made, constraints, and file paths or URLs to read. Put context longer than about 40 lines in `local://panel-<slug>.md` and name that path.
3. "Answer independently. Read-only: NEVER edit files or run commands that change anything."
4. The reply format, with a 400-word cap:

```
POSITION: <your answer in one paragraph>
REASONS: <each with its evidence: file:line, a URL, or "from the brief">
WRONG IF: <what would change your answer>
UNSURE: <what you could not check, or none>
```

## 3. Spawn

Spawn every panelist in one `task` call, so none sees another's answer. Use `name` = the model's short name in CamelCase (`Astra`, `Fable`, `Opus`), with a digit added when the name is taken, and `solutionSpace: "open question; answer not predetermined"`. When a panelist fails or replies off-format, send it one correction brief. If it fails again, report it as missing; NEVER retry with another model.

## 4. Report

1. **Positions**: one line per panelist, with the model that actually ran it (from the result's resolved-model badge or `history://<name>`).
2. **Agree**: points every panelist made, with who said them.
3. **Differ**: each point of disagreement, quoting each side in its own words.
4. **Only one raised**: points a single panelist made that the others did not address.
5. **Open**: the panelists' `UNSURE` items, and any panelist that is missing.

Quote; never paraphrase a disagreement away. When every answer agrees, say so plainly, and add that models sharing a blind spot will agree on it too.
