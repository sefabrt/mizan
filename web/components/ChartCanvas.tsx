"use client";

import { useEffect, useRef } from "react";
import * as echarts from "echarts";

interface ChartCanvasProps {
  option: echarts.EChartsOption;
  height?: number;
  className?: string;
}

export function ChartCanvas({
  option,
  height = 420,
  className = "",
}: ChartCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const chart = echarts.init(el, undefined, { renderer: "canvas" });
    instanceRef.current = chart;

    const ro = new ResizeObserver(() => {
      chart.resize();
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      chart.dispose();
      instanceRef.current = null;
    };
  }, []);

  useEffect(() => {
    const chart = instanceRef.current;
    if (!chart) return;
    chart.setOption(option, { notMerge: true, lazyUpdate: false });
  }, [option]);

  return (
    <div
      ref={containerRef}
      style={{ height }}
      className={`w-full ${className}`}
    />
  );
}