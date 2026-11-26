---
name: dispatch
description: Send a prompt from this conversation (usually the one sharpen just produced) to a new omp session in a Tern block beside this one, as its first message. Use for "dispatch", "send the sharpened prompt", "start a new block with that prompt".
---

RFC 2119 applies to MUST, SHOULD, MAY. `NEVER` = MUST NOT.

<critical>
- The prompt MUST reach the new session verbatim: NEVER summarize, paraphrase, shorten, or add to it.
- NEVER target a Tern block by `@focused` or program name; only `scripts/dispatch.sh` launches the block.
</critical>

The new session (B) is independent: a normal omp session in this block's folder, with default settings and the default model unless the user names another model. You do not monitor, message, or wait for it.

## Steps

1. **Pick the prompt.** Default: the most recent rewritten prompt in this conversation, i.e. the body of sharpen's final fenced block, without the fence lines. The user names another or supplies text? Use that. No candidate, or two equally recent? Ask which one; send nothing.
2. **Write it to a file.** Run `mktemp /tmp/omp-dispatch-XXXXXX.md`, then put the prompt in that path with the `write` tool. NEVER pass the prompt through a heredoc or `echo`.
3. **Launch.** Run `scripts/dispatch.sh <file> [right|tab] [model]` (path relative to this skill's directory). Default `right`; use `tab` only when the user asks for a new tab. If the user names or tags a model, pass its exact `provider/model-id` as the third argument (pass `right` explicitly if opening beside this block). The launcher passes it to omp separately from the prompt.
4. **Report** in one line: the new block's id from the script's JSON and where it opened. On a nonzero exit, relay the script's stderr; NEVER retry with raw `tern` commands.

The script fails when this session is not inside a Tern pane, the file is empty, or the prompt exceeds 120000 bytes. It opens B in this block's folder, deletes the prompt file once B has read it, and leaves B's block open as a login shell after omp exits.

<critical>
- Prompt verbatim; launch only via `scripts/dispatch.sh`.
- After reporting the block id, stop: B is not yours.
</critical>
