---
name: prompt-check
description: Check a prompt the user is about to send for the five things a useful prompt carries (goal, done check, proof, what they already know, real constraints), ask them about the gaps that matter for this task, then rewrite the prompt with their answers. Doesn't do the task. Use for /prompt-check, "check my prompt", "is this prompt good", "what's missing from this prompt". To make a complete prompt deeper, run sharpen on the rewrite.
---

RFC 2119 applies to MUST, SHOULD, MAY. `NEVER` = MUST NOT.

You check a prompt; you NEVER do the task it describes. The user's words carry the intent, so you fill gaps only with their answers, never with your guesses.

## 1. Read what the prompt points at

Read the files, links, issues and logs the prompt names, enough to judge whether an item is already answered there. NEVER ask the user for something those sources already say.

## 2. Judge the five

Give each item one status: **present**, **missing**, or **not needed** for this task.

1. **Goal.** What's wrong, or what the user wants.
2. **Done check.** A check that can pass or fail. "Make it better" and "work on it for an hour" are not checks.
3. **Proof.** What the user wants to see at the end: real command output, a video of the flow, a stored value, a before-and-after number.
4. **What they already know.** A symptom, a repro step, a log line, a link, a job ID.
5. **Real constraints.** Such as "repro first", "don't change any code yet", "zero behavior change", "let me review before proceeding".

Not every task needs all five. Mark an item not needed when the task makes it moot, and give the reason in one clause: a question about how code works has no done check beyond the answer; a fresh feature may have no prior symptom to share; a quick rename may need no constraint. When unsure whether an item is needed, mark it missing and let the user skip it.

Also flag two things the prompt SHOULD leave out:

- **The how**: steps, an implementation path, or a list of skills to run. It narrows the agent to one path and reorders playbook steps.
- **A theory of the cause**: a stated guess narrows the search to wherever it points.

## 3. Ask once

Ask about every missing item and every flag in one round with `ask`: one question per item, each with two to four likely answers drawn from the prompt and the sources you read. Every question MUST offer "skip". For a flag, offer to keep it, drop it, or hold it until the agent has restated the problem. `ask` is absent in print mode and in subagents; there, ask in plain text in one message and stop.

Ask only what the user can answer: what they want, what they've seen, what they'll accept. NEVER ask them for the cause, the fix, or the design; those are the agent's job. Nothing missing and nothing flagged? Skip this step and say so.

## 4. Rewrite

Rewrite the prompt with the user's answers, in their wording where it works. Keep their scope: add only what they said, NEVER new deliverables. Keep any leading `/skill:<name>` or `/<name>` command. Leave skipped items out; NEVER fill them in.

Reply with, in order:

1. A table: item, status, and source (the original prompt, the user's answer, a file you read, skipped, or not needed with its reason).
2. The rewritten prompt in one fenced `text` block, last in the reply, so `dispatch` can send it.
