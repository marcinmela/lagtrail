import { useComputedColorScheme } from '@mantine/core';
import { LineChart } from 'echarts/charts';
import {
  GridComponent,
  LegendComponent,
  MarkLineComponent,
  TooltipComponent,
} from 'echarts/components';
import * as echarts from 'echarts/core';
import type { EChartsCoreOption } from 'echarts/core';
import { CanvasRenderer } from 'echarts/renderers';
import { useEffect, useRef } from 'react';

// Modular imports only (ADR 006).
echarts.use([
  LineChart,
  GridComponent,
  LegendComponent,
  MarkLineComponent,
  TooltipComponent,
  CanvasRenderer,
]);

/** A chart of the tab: a thin wrapper around an option built (and tested) elsewhere. */
export function EChart({
  option,
  height,
  label,
}: {
  option: EChartsCoreOption;
  height: number;
  label: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const scheme = useComputedColorScheme('light');
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    let instance: echarts.ECharts | null = null;
    // ECharts needs a size: draw once the element has one (a hidden tab has none).
    const draw = () => {
      if (element.clientWidth === 0 || element.clientHeight === 0) return;
      if (instance) {
        instance.resize();
      } else {
        instance = echarts.init(element, scheme === 'dark' ? 'dark' : undefined);
        instance.setOption({ ...option, backgroundColor: 'transparent' });
      }
    };
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(element);
    return () => {
      observer.disconnect();
      instance?.dispose();
    };
  }, [option, scheme]);
  return <div ref={ref} style={{ width: '100%', height }} role="img" aria-label={label} />;
}
