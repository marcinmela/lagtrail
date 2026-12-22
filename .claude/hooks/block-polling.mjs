#!/usr/bin/env node
// PreToolUse hook (matcher "Bash"): refuses commands that wait by polling. Every poll is a model request that
// re-reads the whole context; background work wakes the session by itself when it ends.
// Blocks: sleep of 5 s or more, until/while loops around sleep, load-average checks, `gh run watch`,
// `gh pr checks --watch`. A one-off pgrep (cleanup) passes. Short sleeps (< 5 s, e.g. waiting for a port in a test script) pass.
import { readFileSync } from 'node:fs';

/** @type {{ tool_input?: { command?: unknown } }} */
const input = JSON.parse(readFileSync(0, 'utf8') || '{}');
const command = input.tool_input?.command;
const cmd = typeof command === 'string' ? command : '';

/** @type {[RegExp, string][]} */
const rules = [
  [/\b(until|while)\b[^\n]*\bsleep\b/, 'a loop around sleep'],
  [/\bsleep\s+([5-9]|\d{2,})(\.\d+)?\b/, 'sleep of 5 seconds or more'],
  // Reading the load average, not searching for the word: `sysctl … vm.loadavg`, `uptime`, `os.loadavg()`.
  [/\bsysctl\b[^\n]*\bvm\.loadavg\b|^\s*uptime\b|\bloadavg\(\)/, 'polling the load average'],
  [/\bgh\s+run\s+watch\b/, 'gh run watch'],
  [/\bgh\s+pr\s+checks\b[^\n]*--watch/, 'gh pr checks --watch'],
];

const hit = rules.find(([re]) => re.test(cmd));
if (hit) {
  const reason =
    `Blocked: ${hit[1]}. Do not poll. Start long work with run_in_background and end your turn or keep working; ` +
    'the notification wakes you. For CI use the PR monitor, not gh polling.';
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason: reason,
      },
    }),
  );
}
process.exit(0);
