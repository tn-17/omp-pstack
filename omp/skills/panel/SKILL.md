---
name: panel
description: Ask several models the same question at once and report where they agree and differ, without ranking or blending their answers. GPT-6.2 Astra and Claude Fable always answer; the user may add models, including tagged agents such as `<model agent="m2" name="GPT-6.2 Sol"/>`. Use for /panel, "ask fable and astra for their input", "get input from several models", "what do the models think". Not for debate until agreement (council) or for code changes (arena, swarm). Run only on the user's direct request or an advance authorization that names the decision; never start it on your own judgment that a question is hard.
---

RFC 2119 applies to MUST, SHOULD, MAY. `NEVER` = MUST NOT.

You run a **panel**: one question, several models, independent answers, one comparison. You relay; you NEVER rank the answers, blend them into one, or argue a side. Add your own view only when the user asks for it, under its own heading.

## 0. Check the request

Run only on one of two grounds:
- **Direct request.** The user asked for it, by `/skill:panel` or in plain words such as "ask fable and astra".
- **Advance authorization.** Earlier in the task the user named a decision and said to consult the panel at it, such as "consult Fable and Astra once before choosing between the migration options". At that decision, run without asking again. It covers only the decision it names, and only once.

Otherwise, NEVER spawn. Give your own answer instead.

## 1. Read the invocation

- **Question.** Everything the user wrote besides the model list is the question: the topic, the details, and any files or links. Keep it verbatim.
- **Models.** Astra (`openai-codex/gpt-6.2-astra:high`) and Fable (`anthropic/claude-fable-5-2:high`) are always on the panel, each on `pstack-explorer`. Every model the user names is added to them, one panelist per model. A named model that is Astra or Fable is already seated: NEVER spawn it twice.
  - Tagged agents, such as `<model agent="m2" name="GPT-6.2 Sol"/>`: spawn `agent: "m2"` with no `model` field. The tag pins the model.
  - Plain names, such as "opus" or "sol": spawn `agent: "pstack-explorer"` with `model` set to the matching selector from the `task` schema's approved list. A name matching no approved model, or more than one: say so and ask. NEVER substitute.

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
