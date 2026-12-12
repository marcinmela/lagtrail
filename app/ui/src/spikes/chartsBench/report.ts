// SPIKE (S04, risk R6): result types and the Markdown report of the chart benchmark.

/**
 * Time from the call to ECharts' `finished` event (the work: options, layout, painting the
 * canvas; flushed synchronously) and to the next animation frame (on screen), ms.
 */
export interface Timing {
  finished: number;
  frame: number;
}

export interface ExportResult {
  format: 'png' | 'svg';
  ms: number;
  bytes: number;
}

export interface ScenarioResult {
  id: string;
  description: string;
  points: number;
  /** One entry per repetition; the first one includes cold caches and JIT warm-up. */
  renders: Timing[];
  /** Zoom steps (`dispatchAction` dataZoom), from the last repetition. */
  zoom: { label: string; timing: Timing }[];
  /** Panning a 10 % window step by step: per-step time to the next frame, ms. */
  pan?: { steps: number; mean: number; p95: number; max: number };
  exports: ExportResult[];
  error?: string;
}

export interface BenchEnvironment {
  userAgent: string;
  platform: string;
  devicePixelRatio: number;
  viewport: string;
  hardwareConcurrency: number;
  echartsVersion: string;
  inTauri: boolean;
  /** Benchmark parameters (`only`, `repeats`, `flush`), empty for a full run. */
  params: string;
  visibility: string;
  /** Idle `requestAnimationFrame` rate before the run; below ~30 the window was throttled. */
  idleFps: number;
  label: string;
}

export interface BenchResults {
  spike: 'S04 charts';
  schema: 1;
  startedAt: string;
  totalMs: number;
  environment: BenchEnvironment;
  /** Time to generate and aggregate the synthetic data, ms (JS only, for context). */
  dataMs: Record<string, number>;
  scenarios: ScenarioResult[];
}

export function median(values: number[]): number {
  if (values.length === 0) return NaN;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

const ms = (v: number | undefined) =>
  v === undefined || Number.isNaN(v) ? '–' : v < 10 ? v.toFixed(1) : v.toFixed(0);

const bytes = (v: number) =>
  v >= 1_048_576 ? `${(v / 1_048_576).toFixed(1)} MB` : `${Math.round(v / 1024)} kB`;

export function toMarkdown(r: BenchResults): string {
  const env = r.environment;
  const lines = [
    `## Chart benchmark: ${env.label}`,
    '',
    `- WebView: \`${env.userAgent}\``,
    `- ECharts ${env.echartsVersion}, ${env.viewport} CSS px at DPR ${env.devicePixelRatio}, ` +
      `${env.hardwareConcurrency} logical CPUs, in Tauri: ${env.inTauri}, ` +
      `idle frame rate ${env.idleFps} fps (${env.visibility})`,
    ...(env.idleFps < 30
      ? [
          '- **Warning: the window was throttled (hidden or occluded); frame timings are not valid.**',
        ]
      : []),
    `- Started ${r.startedAt}, total ${(r.totalMs / 1000).toFixed(1)} s` +
      (env.params ? `, parameters \`${env.params}\`` : ''),
    '',
    'Work = `setOption` or `dispatchAction(dataZoom)` until the `finished` event, painted',
    'synchronously (`zr.flush()`), ms. Render: first run / median of the rest, then the median',
    'time until the next animation frame (on screen). Pan = a 10 % window moved by 1 % per step.',
    '',
    '| Scenario | Points | Render first | Render median | → frame | Zoom 20 % | Zoom 2 % | Zoom 0.2 % | Zoom out | Pan mean | Pan p95 | PNG 2× | SVG |',
    '|---|---|---|---|---|---|---|---|---|---|---|---|---|',
  ];
  for (const s of r.scenarios) {
    if (s.error) {
      lines.push(`| ${s.id} | ${s.points} | error: ${s.error} ||||||||||| `);
      continue;
    }
    const [first, ...rest] = s.renders;
    const zoom = (label: string) => ms(s.zoom.find((z) => z.label === label)?.timing.finished);
    const exp = (f: 'png' | 'svg') => {
      const e = s.exports.find((x) => x.format === f);
      return e ? `${ms(e.ms)} ms, ${bytes(e.bytes)}` : '–';
    };
    lines.push(
      `| ${s.id} | ${s.points.toLocaleString('en-US')} | ${ms(first?.finished)} | ` +
        `${ms(median(rest.map((t) => t.finished)))} | ${ms(median(rest.map((t) => t.frame)))} | ` +
        `${zoom('20%')} | ${zoom('2%')} | ` +
        `${zoom('0.2%')} | ${zoom('out')} | ${ms(s.pan?.mean)} | ${ms(s.pan?.p95)} | ` +
        `${exp('png')} | ${exp('svg')} |`,
    );
  }
  lines.push('', 'Scenarios:', '');
  for (const s of r.scenarios) lines.push(`- \`${s.id}\`: ${s.description}`);
  lines.push('', 'Data generation (JS, ms): ' + JSON.stringify(r.dataMs));
  return lines.join('\n') + '\n';
}
