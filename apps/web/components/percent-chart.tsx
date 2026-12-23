'use client';
/**
 * A line or column chart of percentages (ApexCharts), e.g. a student's exams over the year.
 *
 *   <PercentChart labels={['Test 1', 'Test 2']} series={[{ name: 'Marks', data: [62, 70] }]} />
 *
 * ApexCharts is kept at 4.x on purpose: its newer versions are no longer under the MIT licence.
 */
import type { ApexOptions } from 'apexcharts';
import dynamic from 'next/dynamic';

// It draws with the browser's window, so not on the server.
const Chart = dynamic(() => import('react-apexcharts'), {
  ssr: false,
  loading: () => <div className="h-64 animate-pulse rounded-xl bg-muted" />,
});

/** Blue and orange: told apart by color-blind people too. */
const COLORS = ['#257de0', '#f47230'];

export function PercentChart({
  type = 'line',
  labels,
  series,
}: {
  type?: 'line' | 'bar';
  labels: string[];
  series: { name: string; data: (number | null)[] }[];
}) {
  // Marks may be below zero in exams with negative marks.
  const lowest = Math.min(0, ...series.flatMap((s) => s.data).filter((v) => v !== null));
  const options: ApexOptions = {
    chart: {
      toolbar: { show: false },
      zoom: { enabled: false },
      animations: { enabled: false },
      fontFamily: 'inherit',
    },
    colors: COLORS,
    stroke: { width: type === 'line' ? 2 : 0, curve: 'straight' },
    markers: { size: type === 'line' ? 4 : 0, strokeWidth: 2 },
    plotOptions: { bar: { columnWidth: '45%', borderRadius: 4, borderRadiusApplication: 'end' } },
    dataLabels: { enabled: false },
    grid: { borderColor: '#e5e7eb' },
    legend: { show: series.length > 1, position: 'top', horizontalAlign: 'left' },
    xaxis: {
      categories: labels,
      tickPlacement: 'between', // room for the first and last label
      labels: { hideOverlappingLabels: true, trim: true, rotate: -30, maxHeight: 70 },
      axisTicks: { show: false },
      tooltip: { enabled: false },
    },
    yaxis: {
      min: lowest < 0 ? Math.floor(lowest / 25) * 25 : 0,
      max: 100,
      tickAmount: 4,
      labels: { formatter: (value) => `${Math.round(value)}%` },
    },
    tooltip: {
      shared: true,
      intersect: false,
      y: {
        formatter: (value) =>
          value === null || value === undefined ? '—' : `${Math.round(value * 10) / 10}%`,
      },
    },
  };
  return (
    <div className="min-w-0 [&_.apexcharts-canvas]:max-w-full">
      <Chart type={type} height={256} options={options} series={series} />
    </div>
  );
}
