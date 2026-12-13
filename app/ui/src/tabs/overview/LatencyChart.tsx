import { useComputedColorScheme } from '@mantine/core';
import { BarChart, LineChart } from 'echarts/charts';
import {
  AxisPointerComponent,
  GridComponent,
  LegendComponent,
  TooltipComponent,
} from 'echarts/components';
import * as echarts from 'echarts/core';
import { CanvasRenderer } from 'echarts/renderers';
import { useEffect, useRef } from 'react';
import { useT } from '../../i18n';
import { chartOption } from './chartOption';
import type { Chart } from './types';

// Modular imports only (ADR 006).
echarts.use([
  LineChart,
  BarChart,
  GridComponent,
  LegendComponent,
  TooltipComponent,
  AxisPointerComponent,
  CanvasRenderer,
]);

/** The chart itself: a thin wrapper around `chartOption`, which the tests check. */
export function LatencyChart({ chart, height = 320 }: { chart: Chart; height?: number }) {
  const t = useT();
  const ref = useRef<HTMLDivElement>(null);
  const scheme = useComputedColorScheme('light');

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const option = {
      ...chartOption(chart, {
        gateway: t('overview-chart-gateway'),
        internet: t('overview-chart-internet'),
        dns: t('overview-chart-dns'),
        loss: t('overview-chart-loss'),
        latencyAxis: t('overview-chart-latency-axis'),
        lossAxis: t('overview-chart-loss-axis'),
      }),
      backgroundColor: 'transparent',
    };
    let instance: echarts.ECharts | null = null;
    // ECharts needs a size: draw once the element has one (a hidden tab has none).
    const draw = () => {
      if (element.clientWidth === 0 || element.clientHeight === 0) return;
      if (instance) {
        instance.resize();
      } else {
        instance = echarts.init(element, scheme === 'dark' ? 'dark' : undefined);
        instance.setOption(option);
      }
    };
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(element);
    return () => {
      observer.disconnect();
      instance?.dispose();
    };
  }, [chart, scheme, t]);

  return (
    <div
      ref={ref}
      style={{ width: '100%', height }}
      role="img"
      aria-label={t('overview-chart-title')}
    />
  );
}
