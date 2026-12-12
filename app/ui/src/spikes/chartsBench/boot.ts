// SPIKE (S04): loads the benchmark and reports load errors in the window title, which the
// app prints to stderr (charts_bench.rs). Errors while importing main.ts land here.
const report = (text: string) => {
  document.title = `SPIKE: chart benchmark: ${text}`;
  console.error(text);
};
window.addEventListener('error', (e) => report(`error: ${e.message}`));
window.addEventListener('unhandledrejection', (e) =>
  report(`unhandled rejection: ${String(e.reason)}`),
);
import('./main').catch((e: unknown) =>
  report(`failed to load: ${e instanceof Error ? `${e.message} ${e.stack}` : String(e)}`),
);
