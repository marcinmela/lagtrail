// Chart SVG export (S17, ADR 022): the chart's option drawn again by the SVG renderer.
import { LineChart } from 'echarts/charts';
import { GridComponent, LegendComponent } from 'echarts/components';
import * as echarts from 'echarts/core';
import { SVGRenderer } from 'echarts/renderers';
import { afterEach, describe, expect, it } from 'vitest';
import { chartSvg } from './chartImage';

echarts.use([LineChart, GridComponent, LegendComponent, SVGRenderer]);

/** A small chart; server-side SVG, so the test needs no canvas. */
function chart(theme?: string): echarts.ECharts {
  const c = echarts.init(null, theme, { renderer: 'svg', ssr: true, width: 400, height: 200 });
  c.setOption({
    animation: false,
    legend: {},
    xAxis: { type: 'category', data: ['a', 'b', 'c'] },
    yAxis: { type: 'value' },
    series: [{ type: 'line', name: 'DNS routera', data: [1, 3, 2] }],
  });
  return c;
}

afterEach(() => document.documentElement.removeAttribute('data-mantine-color-scheme'));

describe('chart SVG', () => {
  it('is a standalone SVG document with the series and its legend', () => {
    const svg = chartSvg(chart());
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).toContain('width="400"');
    expect(svg).toContain('DNS routera');
    expect(svg).toContain('<path');
  });

  it('keeps the dark theme, so its text stays readable on the dark background', () => {
    const light = chartSvg(chart());
    document.documentElement.setAttribute('data-mantine-color-scheme', 'dark');
    // The app draws in the dark theme when the page is dark.
    const dark = chartSvg(chart('dark'));
    expect(dark).toContain('#1a1b1e');
    const legendFill = (svg: string) => /fill="([^"]+)"[^>]*>DNS routera/.exec(svg)?.[1];
    expect(legendFill(dark)).toBeDefined();
    expect(legendFill(dark)).not.toBe(legendFill(light));
  });
});
