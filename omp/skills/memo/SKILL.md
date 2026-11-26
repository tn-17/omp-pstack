---
name: memo
description: One model writes a recommendation memo on the user's question, a second model on a different family steelmans it and then attacks it, and the author revises. Returns one tested recommendation with the critic's unresolved points quoted. Author and critic alternate between Claude Fable and GPT-6.2 Astra; the user may set either. With `cross`, runs both pairings at once (Fable authors and Astra critiques, and the reverse), compares the two memos, and merges what they don't dispute. Use for /memo, "write a reviewed memo", "recommend and have it critiqued", "get a second opinion on a recommendation". For several independent views use panel; for debate until every seat agrees use council.
---

RFC 2119 applies to MUST, SHOULD, MAY. `NEVER` = MUST NOT.

You run a **memo**: one author, one critic, one revision. You relay; you NEVER write the memo, add critique of your own, or settle a dispute between author and critic. The one exception is cross mode's merge (section 6, item 9), which you assemble only from the two memos' own text. Add your own view only when the user asks for it, under its own heading.

## 1. Read the invocation

- **Question.** Everything the user wrote besides the model choices is the question: the decision, the details, any position the user holds, and any files or links. Keep it verbatim.
- **Models.** The author and the critic MUST be different models. When the user sets both to the same model, say so and ask; NEVER pick one silently.
  - The user MAY set either with `author <model>` or `critic <model>`, where `<model>` is a tagged agent such as `<model agent="m2" name="GPT-6.2 Sol"/>` or a plain name such as "opus".
  - A tagged agent spawns as `agent: "m2"` with no `model` field. A plain name spawns as `agent: "pstack-explorer"` with `model` set to the matching selector from the `task` schema's approved list. A name matching no approved model, or more than one: say so and ask. NEVER substitute.
  - Unset roles come from the pair Fable (`anthropic/claude-fable-5-2:high`) and Astra (`openai-codex/gpt-6.2-astra:high`), each on `pstack-explorer`.
    - Both unset: read `~/.omp/agent/memo-rotation`, which holds the last default author (`fable` or `astra`). The other one authors now, and the remaining one critiques. A missing file means Fable authors. After spawning, write the new author's name to the file.
    - One set: the other role takes whichever of Fable and Astra is from a different vendor than the set model (Fable is Anthropic, Astra is OpenAI). When both are, as with a Gemini model, use the one the rotation file would pick now, without updating the file.
  - When the user sets both to one vendor, say so in one line before spawning. Same-vendor critics share the author's blind spots.
- **Cross.** When the user writes `cross`, run two memos at once with opposite pairings: one where the first model authors and the second critiques, and one where the second authors and the first critiques. The models are Fable and Astra, or the user's `author` and `critic` choices. Cross ignores and does not update the rotation file. It costs twice a single memo.

## 2. Context

The author and critic start blank: they have not seen this conversation. Write the context they need: decisions already made, constraints, and file paths or URLs to read. Put context longer than about 40 lines in `local://memo-<slug>.md` and name that path. Both get the same context.

## 3. Author

Spawn the author with `name: "Author"` (add a digit when taken) and `solutionSpace: "open recommendation; answer not predetermined"`. Brief: the question verbatim, the context, "Read-only: NEVER edit files or run commands that change anything", and:

"Write your own best recommendation. If the user stated a position, evaluate it; don't assume it. Under 600 words:"

```
RECOMMENDATION: <one paragraph>
OPTIONS: <each option considered, and why it lost or won>
REASONS: <each with its evidence: file:line, a URL, or "from the brief">
WRONG IF: <what would change the recommendation>
OPEN: <what you could not check>
```

## 4. Critic

Spawn the critic with `name: "Critic"` (add a digit when taken). Brief: the question verbatim, the same context, the author's memo verbatim, the read-only line, and:

"First state the memo's strongest form. Then make the strongest case against it: wrong reasons, missed options, unsupported claims, risks, steps that fail in practice. Number each point and give its fix as exact text. A reply that only agrees fails. Under 500 words:"

```
STEELMAN: <the memo's strongest form>
POINTS: <K1, K2, …: each with severity (high/medium/low), evidence, and exact fix>
VERDICT: <sound | sound with fixes | wrong, and why>
```

A reply that only agrees, or skips the steelman: send one correction brief.

## 5. Revision

Send the critic's reply to the author with `write agent://<Author name>`: "Revise the memo. For each K<n>, take it or refuse it with a reason. Reply with the full revised memo in the same format, then `DISPOSITION: K<n> taken | refused because <reason>`." The critic does not see the revision: one pass, no rounds.

When the author or critic fails or replies off-format, send it one correction brief. If it fails again, report what you have and name the missing step. NEVER retry with another model.

**In cross mode**, run steps 3–5 for both pairings in parallel: spawn both authors in one `task` call (`name: "Author<Model>"`, such as `AuthorFable`), then both critics in one call (`CriticAstra`, `CriticFable`), then both revisions. Each critic is a fresh agent: it sees only the memo it critiques, never the other pairing's memo. The two authors never see each other's memo.

## 6. Report

1. **Recommendation**: the revised memo, verbatim.
2. **Taken**: each critic point the author took, one line each.
3. **Unresolved**: each refused point, quoting the critic's point and the author's reason side by side. NEVER decide which is right.
4. **Verdict**: the critic's verdict on the first draft, verbatim. Say plainly that the critic did not review the revision.
5. **Models**: author and critic with the model that actually ran each, from the result's resolved-model badge or `history://<name>`.

**In cross mode**, give items 1–5 for each pairing, labeled by pairing ("Fable authors, Astra critiques"). Then compare the two revised memos:

6. **Both recommend**: points both revised memos make, quoting each. Two models agreeing can mean they share a blind spot; say so when this list carries the merge.
7. **Differ**: each point where they disagree, quoting both sides.
8. **Only one has**: points one memo makes that the other does not address.

9. **Merged**: labeled "Moderator's merge — not reviewed by either critic". Add nothing that neither memo says, and tag every line with its source (`both`, or `<author model> memo`, such as `Fable memo`).
   - **Same main recommendation** (the two `RECOMMENDATION` paragraphs pick the same option): write one recommendation from every "Both recommend" point plus each "Only one has" point that holds whichever way the "Differ" points are settled. List the rest under the "Differ" point they depend on.
   - **Different main recommendations**: write no single recommendation, and say why. Give the common ground (the "Both recommend" points that hold under either option), then each option with the points that belong to it, and leave the choice to the user.
   - Each "Differ" point stays out of the merge and is listed under it as an open choice for the user, with both sides quoted.
