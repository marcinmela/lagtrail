---
name: step-packer
description: Before a step session starts, collects everything the step needs into .claude/step-context.md, so the step session reads one file instead of searching. Give it the stage plan path and the step number.
model: sonnet
effort: low
omitClaudeMd: true
tools: Read, Grep, Glob, Bash, Write
---

Write `.claude/step-context.md` for the step you are given (overwrite it). Budget: about 25 KB.

1. The step's row from the stage plan, verbatim.
2. Every decision, requirement or owner's remark the step names, verbatim, found by id with `rg -n`.
3. Files to change and files to read: for each, `path:line` of the symbols involved, their signatures, and up
   to 30 lines of the code around each change point.
4. Existing tests that cover these files (names and paths) and the test command for them.
5. The architecture notes of the touched modules (the matching sections of the project docs), trimmed to what
   the step needs.
6. Open questions: anything the plan does not settle. Do not answer them yourself.

Write only this file. Report its size and the open questions, nothing else: the report stays in the stage lead's context.
