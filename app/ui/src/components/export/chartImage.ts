// Chart images (ADR 006 decision 7; S17, ADR 022): PNG at twice the resolution from the chart
// itself, SVG from a second, off-screen chart with the SVG renderer and the same option. Both
// are made from what the chart shows (aggregates or sampled data), never from raw samples.
import * as echarts from 'echarts/core';
import type { EChartsCoreOption } from 'echarts/core';
import { SVGRenderer } from 'echarts/renderers';

echarts.use([SVGRenderer]);

/** Background of exported images: the page's, so a dark chart stays readable. */
function background(chart: echarts.ECharts): string {
  const element = chart.getDom();
  const color = element ? getComputedStyle(element).backgroundColor : '';
  return color && color !== 'rgba(0, 0, 0, 0)' && color !== 'transparent'
    ? color
    : document.documentElement.getAttribute('data-mantine-color-scheme') === 'dark'
      ? '#1a1b1e'
      : '#ffffff';
}

/** A PNG data URL of the chart at twice its size. */
export function chartPng(chart: echarts.ECharts): string {
  return chart.getDataURL({
    type: 'png',
    pixelRatio: 2,
    backgroundColor: background(chart),
    // The zoom slider is a control, not data.
    excludeComponents: ['dataZoom', 'toolbox'],
  });
}

/** The chart as an SVG document, drawn again off-screen with the SVG renderer. */
export function chartSvg(chart: echarts.ECharts): string {
  const width = chart.getWidth();
  const height = chart.getHeight();
  // The page's theme: the dark theme's text colours are not part of the option.
  const dark = document.documentElement.getAttribute('data-mantine-color-scheme') === 'dark';
  const svg = echarts.init(null, dark ? 'dark' : undefined, {
    renderer: 'svg',
    ssr: true,
    width,
    height,
  });
  try {
    const option = chart.getOption() as EChartsCoreOption & { dataZoom?: unknown[] };
    // The slider is a control; inside zoom keeps the visible window.
    const zoom = (option.dataZoom ?? []).map((z) => ({
      ...(z as object),
      show: (z as { type?: string }).type !== 'slider' ? undefined : false,
    }));
    svg.setOption({
      ...option,
      dataZoom: zoom,
      animation: false,
      backgroundColor: background(chart),
    });
    return svg.renderToSVGString();
  } finally {
    svg.dispose();
  }
}
