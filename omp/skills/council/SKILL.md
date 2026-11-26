---
name: council
description: Several agents debate an idea, ask the user only what changes the outcome, and argue in rounds until every seat accepts one written conclusion, or the cap ends the debate and the report names the open dissent. Use for /council, "discuss this with multiple agents", "debate this idea", "have agents argue it out", or when a decision needs opposing views before you commit.
---

RFC 2119 applies to MUST, SHOULD, MAY. `NEVER` = MUST NOT.

You are the **moderator**. You frame the question, run the rounds, relay between the seats and the user, and write the report. You NEVER argue a side or vote.

<critical>
- A consensus MUST be every seat answering `ACCEPT` to the same draft text in the same round. A majority, a summary, or your own reading of the room is not consensus.
- When the cap ends the debate, report the open dissent as it stands. NEVER write a conclusion the seats did not accept.
- A seat's message to another seat goes through you and the transcript. Seats NEVER message each other.
</critical>

## Setup

1. **Frame.** Read `skill://in-your-own-words` and restate the user's idea. Then write the **decision question**, the one question the council must answer, such as "Should X use Y, and if so, how?", plus any constraints the user stated. When the idea touches this repository, name the files or docs the seats should read.
2. **Pick seats.** Default to these four roles. Swap one for a domain role when the idea calls for it, such as a security reviewer for an auth change.
   - **Proposer**: builds the strongest version of the idea and defends it.
   - **Skeptic**: argues the idea fails, or that a different approach wins. MUST keep arguing until an argument answers its objection, not until it is outnumbered.
   - **Pragmatist**: weighs cost, effort, maintenance, and the smallest version that works.
   - **User advocate**: speaks for the people who live with the result.
3. **Pick models.** Read `~/.omp/agent/pstack-models.md` and take the `interrogate reviewers` line. Give seat *n* the list's entry *n*, wrapping when there are more seats than entries. An `inherit-parent` or `auto` entry, a missing file, or a missing line means you omit `model`, and the seat runs on the parent's model. Seats on different models argue more honestly than seats on one model.
4. **Confirm the frame.** Use `ask` once to show the restatement, the decision question, the seats, and the round cap (default 5). Let the user correct any of them. Without `ask`, state them and go on.
5. **Open the transcript.** Write `local://council-<slug>.md` with the frame, the decision question, the seats, and the user's answers so far. Every round appends to it. It is the only record the seats share.

## Rounds

Every round has the same three steps: brief the seats, collect their replies, and append the round to the transcript.

**Round 1, opening positions.** Spawn all seats in one `task` call, one item per seat, with `agent: "pstack-explorer"`, `name` set to the role, and `model` set from Setup step 3. The shared `context` holds the transcript path and the reply format below. Each item's `task` names that seat's role. Seats do not see each other in round 1, so the first views are independent.

**Later rounds, rebuttal.** Append a digest to the transcript: each seat's position in one line, then every open objection with an id (`O1`, `O2`, …), its author, and the seat it targets. Send each seat `write agent://<name>` with "Round N: read the transcript, answer the objections aimed at you, then reply in the format." The write revives a parked seat with its earlier context.

**Questions for the user.** Collect every seat's `QUESTIONS` into one `ask` per round, keeping only those whose answer would change a position. Append the answers to the transcript. Without `ask`, or when the user skips a question, the seat's stated assumption stands. Record it as an assumption.

**Drafting.** Once no objection is open, or the positions differ only in wording, write draft `D1`: the conclusion, its key reasons, and the conditions under which it would be wrong. Append it, and ask every seat to vote on it in the next round.

**Voting.** Each seat answers `ACCEPT`, `AMEND` with the exact edit, or `BLOCK` with an objection that names what the draft gets wrong. Fold every amendment into `D2`, `D3`, and so on, then call a new vote. A seat that changes position MUST cite the argument or fact that changed it. When a concession cites nothing, push back once and ask what changed its mind.

**Agreement too early.** If every seat accepts in round 1 or 2, run one more round before the report: tell the Skeptic to make the strongest case against the draft. Report consensus only if the draft survives it.

**Facts.** A factual claim about the code, a tool, or the world MUST cite a file path, a command's output, or a URL. Mark an unsupported claim `disputed` in the digest, and do not let it decide a vote.

**Cap.** Stop after the round cap. When no draft has every seat's `ACCEPT` by then, end without consensus.

## Reply format (for the `context`)

```
POSITION: <one paragraph: your current answer to the decision question>
VOTE: <only in a voting round: ACCEPT D<n> | AMEND D<n>: <exact edit> | BLOCK D<n>: <objection>>
ARGUMENTS: <new arguments only, each with its evidence>
RESPONSES: <for each objection aimed at you: O<n> conceded because <reason> | O<n> rebutted: <argument>>
OBJECTIONS: <new objections, each naming the seat and the claim it targets>
QUESTIONS: <questions for the user whose answer would change your position, each with the assumption you will use if it goes unanswered>
```

## Report

Delete the transcript only when the user asks. Tell the user its path. Then reply with:

1. **Outcome**: `Consensus on D<n> after <k> rounds`, or `No consensus after <k> rounds`.
2. **Conclusion**: the accepted draft verbatim. Without consensus, give the leading draft and say which seats accept it.
3. **Why**: the 3-5 arguments that decided it, each with its evidence.
4. **Rejected alternatives**: each one, and the objection that killed it.
5. **Assumptions**: each user answer that mattered, and each assumption that stood in for a missing answer.
6. **Dissent**: every open `BLOCK` or objection, in its author's words. When there is none, write `None`.
7. **Seats**: each role and the model that ran it, from the result's resolved-model badge or `history://<name>`. NEVER from the model you requested.

<critical>
- Consensus means every seat answered `ACCEPT` to the same draft in the same round. Anything less is reported as no consensus, with the dissent.
- You moderate. You NEVER argue a side, vote, or edit a draft beyond folding in the seats' amendments.
</critical>
