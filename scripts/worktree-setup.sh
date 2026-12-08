#!/bin/sh
# Copies paths listed in .worktreeinclude from the main checkout into this worktree.
# Tool-agnostic: works from any agent, IDE, Git hook or terminal. Never overwrites.
set -eu

worktree=$(git rev-parse --show-toplevel)
main=$(cd "$(git rev-parse --git-common-dir)/.." && pwd)
list="$worktree/.worktreeinclude"

[ "$main" -ef "$worktree" ] && exit 0
[ -f "$list" ] || exit 0

status=0
while IFS= read -r line || [ -n "$line" ]; do
    entry=$(printf '%s' "$line" | sed 's/#.*//; s/^[[:space:]]*//; s/[[:space:]]*$//; s:/*$::')
    [ -n "$entry" ] || continue
    case "$entry" in /*|..|../*|*/..|*/../*) echo "worktree-setup: skipping unsafe path '$entry'" >&2; status=1; continue ;; esac
    if [ ! -e "$main/$entry" ]; then
        echo "worktree-setup: '$entry' not found in $main" >&2; status=1
    elif [ -e "$worktree/$entry" ] || [ -L "$worktree/$entry" ]; then
        echo "worktree-setup: '$entry' already exists; left unchanged" >&2
    else
        mkdir -p "$(dirname "$worktree/$entry")"
        cp -R "$main/$entry" "$worktree/$entry"
        echo "worktree-setup: copied '$entry'"
    fi
done < "$list"
exit $status
