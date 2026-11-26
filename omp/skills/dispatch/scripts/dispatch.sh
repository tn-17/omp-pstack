#!/usr/bin/env bash
# Start a new omp block in Tern, beside the calling block and in its folder, with PROMPT_FILE as its first message.
# usage: dispatch.sh PROMPT_FILE [right|tab] [MODEL]
set -euo pipefail

file=${1:?usage: dispatch.sh PROMPT_FILE [right|tab] [MODEL]}
where=${2:-right}
model=${3:-}

[ -n "${TERN_PANE:-}" ] || { echo "dispatch: not inside a Tern pane (TERN_PANE unset)" >&2; exit 1; }
[ -s "$file" ] || { echo "dispatch: prompt file missing or empty: $file" >&2; exit 1; }
size=$(wc -c <"$file")
# Linux caps one argv string at 128 KiB.
((size <= 120000)) || { echo "dispatch: prompt is $size bytes; limit is 120000" >&2; exit 1; }

# The calling block's session and folder come from Tern, not from this shell's $PWD.
read -r session cwd < <(tern inspect --json | jq -r --argjson b "$TERN_PANE" \
	'first(.sessions[] as $s | $s.tabs[].blocks[] | select(.id == $b) | "\($s.id) \(.cwd)")')
[ -n "${session:-}" ] && [ -d "${cwd:-}" ] || { echo "dispatch: Tern has no block $TERN_PANE" >&2; exit 1; }

# B reads the prompt, deletes the file, runs omp, then stays a normal shell after omp exits.
# `--` keeps a prompt starting with `-` or `@`, or naming a subcommand, as message text.
# Bun drops a `--` right after the script path (omp is a bun script; can1357/oh-my-pi#20611), so a flag goes first.
launch=(--cwd "$cwd" -- bash -c 'p=$(cat "$1") && rm -f "$1" && shift && omp --cwd "$PWD" "$@" -- "$p"; exec "${SHELL:-bash}" -l' dispatch "$file")
if [[ -n "$model" ]]; then
	launch+=("--model=$model")
fi

case $where in
right) tern split "$TERN_PANE" right --json "${launch[@]}" ;;
tab) tern new tab "$session" --json "${launch[@]}" ;;
*)
	echo "dispatch: placement must be right or tab (got: $where)" >&2
	exit 2
	;;
esac
