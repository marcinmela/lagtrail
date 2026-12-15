import { useComputedColorScheme } from '@mantine/core';
import { BarChart, LineChart, ScatterChart } from 'echarts/charts';
import {
  AxisPointerComponent,
  DataZoomInsideComponent,
  DataZoomSliderComponent,
  GridComponent,
  LegendComponent,
  MarkAreaComponent,
  TooltipComponent,
} from 'echarts/components';
import * as echarts from 'echarts/core';
import type { EChartsCoreOption } from 'echarts/core';
import { CanvasRenderer } from 'echarts/renderers';
import { useEffect, useRef } from 'react';
import type { Range } from './chartOption';

// Modular imports only (ADR 006).
echarts.use([
  LineChart,
  BarChart,
  ScatterChart,
  GridComponent,
  LegendComponent,
  TooltipComponent,
  AxisPointerComponent,
  DataZoomInsideComponent,
  DataZoomSliderComponent,
  MarkAreaComponent,
  CanvasRenderer,
]);

/** How long a zoom must rest before the visible window is read again at a finer resolution. */
export const ZOOM_SETTLE_MS = 250;

interface ZoomEvent {
  start?: number;
  end?: number;
  startValue?: number;
  endValue?: number;
  batch?: ZoomEvent[];
}

/** The visible window of a zoom event, from its percentages or values. */
export function visibleWindow(event: ZoomEvent, range: Range): Range {
  const e = event.batch?.[0] ?? event;
  const span = range.to - range.from;
  const from = e.startValue ?? range.from + (span * (e.start ?? 0)) / 100;
  const to = e.endValue ?? range.from + (span * (e.end ?? 100)) / 100;
  return { from: Math.max(range.from, from), to: Math.min(range.to, to) };
}

/**
 * One chart of the pair. The first render sets the whole option; later ones replace only the
 * series and keep the zoom, unless the range changed (`range` in the option resets it).
 */
function useChart(
  ref: React.RefObject<HTMLDivElement | null>,
  option: EChartsCoreOption,
  rangeKey: string,
  group: string,
  onZoom?: (event: ZoomEvent) => void,
) {
  const scheme = useComputedColorScheme('light');
  const instance = useRef<echarts.ECharts | null>(null);
  const lastRange = useRef<string | null>(null);
  const setOption = useRef<(() => void) | null>(null);
  const zoomHandler = useRef(onZoom);
  useEffect(() => {
    zoomHandler.current = onZoom;
  }, [onZoom]);

  // Create and dispose with the element and the colour scheme.
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    let chart: echarts.ECharts | null = null;
    // ECharts needs a size: draw once the element has one (a hidden tab has none).
    const draw = () => {
      if (element.clientWidth === 0 || element.clientHeight === 0) return;
      if (chart) {
        chart.resize();
        return;
      }
      chart = echarts.init(element, scheme === 'dark' ? 'dark' : undefined);
      chart.group = group;
      echarts.connect(group);
      chart.on('datazoom', (e) => zoomHandler.current?.(e as ZoomEvent));
      instance.current = chart;
      lastRange.current = null;
      setOption.current?.();
    };
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(element);
    return () => {
      observer.disconnect();
      chart?.dispose();
      instance.current = null;
    };
  }, [ref, scheme, group]);

  useEffect(() => {
    setOption.current = () => {
      const chart = instance.current;
      if (!chart) return;
      const fresh = lastRange.current !== rangeKey;
      lastRange.current = rangeKey;
      if (fresh) {
        chart.setOption({ ...option, backgroundColor: 'transparent' }, { notMerge: true });
      } else {
        // Keep the zoom: everything but the dataZoom components.
        const rest: Record<string, unknown> = { ...option };
        delete rest.dataZoom;
        chart.setOption(rest, { replaceMerge: ['series'], lazyUpdate: true });
      }
    };
    setOption.current();
  }, [option, rangeKey]);
  return instance;
}

/**
 * The latency chart and the failures chart, zoomed together (`echarts.connect`); returns the two
 * elements, so each can sit in its own card (mockup 03).
 */
export function useMonitorCharts({
  latency,
  failures,
  range,
  latencyLabel,
  failuresLabel,
  onView,
  resetKey,
  latencyHeight = 260,
  failuresHeight = 150,
}: {
  latency: EChartsCoreOption;
  failures: EChartsCoreOption;
  range: Range;
  /** A new value redraws from scratch and resets the zoom (a new range, "zoom out"). */
  resetKey: string;
  latencyLabel: string;
  failuresLabel: string;
  /** The visible window after a zoom has settled. */
  onView: (view: Range) => void;
  latencyHeight?: number;
  failuresHeight?: number;
}) {
  const top = useRef<HTMLDivElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rangeKey = `${range.from}-${range.to}-${resetKey}`;
  const group = 'monitors-charts';
  const onZoom = (event: ZoomEvent) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => onView(visibleWindow(event, range)), ZOOM_SETTLE_MS);
  };
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const topChart = useChart(top, latency, rangeKey, group, onZoom);
  // A zoom in either chart reaches the other; both report it, the timer keeps one.
  const bottomChart = useChart(bottom, failures, rangeKey, group, onZoom);
  return {
    /** The ECharts instances, for exporting images (S17). */
    topChart: () => topChart.current,
    bottomChart: () => bottomChart.current,
    top: (
      <div
        ref={top}
        style={{ width: '100%', height: latencyHeight }}
        role="img"
        aria-label={latencyLabel}
      />
    ),
    bottom: (
      <div
        ref={bottom}
        style={{ width: '100%', height: failuresHeight }}
        role="img"
        aria-label={failuresLabel}
      />
    ),
  };
}
