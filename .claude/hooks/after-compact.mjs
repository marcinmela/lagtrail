#!/usr/bin/env node
// SessionStart hook (matcher "compact"): after a compaction, gives the session back its notes
// (.claude/stage-notes.md) and, when a step pack exists, its context (.claude/step-context.md), both untracked, so it
// goes on without re-discovering them. A hook's output joins the context only up to 10 000 characters (more is saved
// to a file the session never reads), so it is cut to fit: the head of the notes (their summary) and their newest
// part, which is at the end.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const LIMIT = 9000;
const HEAD = 1500;

/**
 * The head and the tail of `text`, together at most `size` characters.
 * @param {string} text
 * @param {number} size
 * @returns {string}
 */
function fit(text, size) {
  if (text.length <= size) return text;
  const head = text.slice(0, Math.min(HEAD, Math.floor(size / 3)));
  const cut = head.lastIndexOf('\n');
  const kept = cut > 0 ? head.slice(0, cut + 1) : head;
  const tail = text.slice(text.length - (size - kept.length - 40));
  return `${kept}\n…(older notes cut: the whole file is on disk)…\n${tail.slice(tail.indexOf('\n') + 1)}`;
}

/** Each file with its share of the output when both exist. @type {{ name: string, part: number }[]} */
const FILES = [
  { name: '.claude/stage-notes.md', part: 0.65 },
  { name: '.claude/step-context.md', part: 0.35 },
];
const files = FILES.filter(({ name }) => existsSync(join(root, name)));

let out =
  'The context was just compacted. Do not re-read files to rebuild it: go on from the summary, your brief and the ' +
  'notes below; read a file again only for the lines you are about to change. If this is the second compaction in ' +
  'this step, finish the hand-off now (commit, notes, report) and end the step.\n';
if (files.length === 0) {
  out += 'There is no .claude/stage-notes.md yet: write one now (CLAUDE.md, Working economy).\n';
}
for (const { name, part } of files) {
  const text = readFileSync(join(root, name), 'utf8');
  const size = Math.floor(LIMIT * (files.length === 1 ? 1 : part));
  out += `\n## ${name} (untracked)\n\n${fit(text, size)}\n`;
}
process.stdout.write(out);
