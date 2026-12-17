#!/usr/bin/env bash
# SessionStart hook (matcher "compact"): after the context was compacted, give the session its
# stage notes back, so nothing decided earlier in the stage is lost with the summary.
notes="${CLAUDE_PROJECT_DIR:-.}/.claude/stage-notes.md"
echo "The context was just compacted. Re-read your brief and the docs sections it names before going on."
if [ -f "$notes" ]; then
  echo "Your stage notes (.claude/stage-notes.md, untracked):"
  echo
  cat "$notes"
else
  echo "There is no .claude/stage-notes.md yet: write one now (see Working economy in CLAUDE.md)."
fi
exit 0
