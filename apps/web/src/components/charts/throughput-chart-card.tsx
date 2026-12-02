import * as echarts from 'echarts'
import { Download, Table as TableIcon, TrendingUp } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTheme } from '@/app/theme-provider'
import { Button } from '@/components/ui/button'
import type { ThroughputPoint } from '@/lib/fixtures'

interface ThroughputChartCardProps {
  title: string
  data: ThroughputPoint[]
  provenanceLabel?: string
}

export function ThroughputChartCard({
  title,
  data,
  provenanceLabel = 'DEMO FIXTURE · Units: reads/min & cumulative reads',
}: ThroughputChartCardProps) {
  const [viewMode, setViewMode] = useState<'chart' | 'table'>('chart')
  const [timeRange, setTimeRange] = useState<'15m' | '1h' | 'all'>('all')
  const chartRef = useRef<HTMLDivElement | null>(null)
  const { theme } = useTheme()

  const filtered = data.filter((pt) => timeRange === 'all' || pt.window === timeRange)

  useEffect(() => {
    if (viewMode !== 'chart' || !chartRef.current) return
    // jsdom does not implement HTMLCanvasElement.getContext; skip ECharts init in unit tests.
    if (typeof window !== 'undefined' && /jsdom/i.test(window.navigator.userAgent)) return

    let chart: echarts.ECharts | null = null
    try {
      chart = echarts.init(chartRef.current)
      const isDark = theme === 'dark'
      const textColor = isDark ? '#A0B0B4' : '#64747B'
      const borderColor = isDark ? '#304047' : '#DCE4E6'
      const primaryColor = isDark ? '#65B8AE' : '#176B68'
      const infoColor = isDark ? '#78B2DA' : '#2D6F9F'

      chart.setOption({
        animation: false,
        tooltip: { trigger: 'axis' },
        legend: {
          data: ['Throughput (reads/min)', 'Cumulative Reads (reads)'],
          textStyle: { color: textColor, fontSize: 12 },
          bottom: 0,
        },
        grid: { left: 52, right: 56, top: 18, bottom: 38 },
        xAxis: {
          type: 'category',
          data: filtered.map((d) => d.timeLabel),
          axisLabel: { color: textColor, fontSize: 11 },
          axisLine: { lineStyle: { color: borderColor } },
        },
        yAxis: [
          {
            type: 'value',
            name: 'reads/min',
            nameTextStyle: { color: textColor, fontSize: 11 },
            axisLabel: { color: textColor, fontSize: 11 },
            splitLine: { lineStyle: { color: borderColor } },
          },
          {
            type: 'value',
            name: 'reads',
            nameTextStyle: { color: textColor, fontSize: 11 },
            axisLabel: { color: textColor, fontSize: 11 },
            splitLine: { show: false },
          },
        ],
        series: [
          {
            name: 'Throughput (reads/min)',
            type: 'line',
            smooth: false,
            data: filtered.map((d) => d.readsPerMin),
            itemStyle: { color: primaryColor },
          },
          {
            name: 'Cumulative Reads (reads)',
            type: 'line',
            yAxisIndex: 1,
            smooth: false,
            data: filtered.map((d) => d.cumulativeReads),
            itemStyle: { color: infoColor },
          },
        ],
      })
    } catch {
      return
    }

    const onResize = () => chart?.resize()
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      chart?.dispose()
    }
  }, [filtered, theme, viewMode])

  const handleExportCsv = () => {
    const header = 'time_label,reads_per_min,cumulative_reads\n'
    const rows = filtered
      .map((d) => `${d.timeLabel},${d.readsPerMin},${d.cumulativeReads}`)
      .join('\n')
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'streamguard-throughput-demo.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <section className="rounded-xl border border-border bg-surface p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
          <p className="text-xs text-muted-foreground">{provenanceLabel}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {(['15m', '1h', 'all'] as const).map((r) => (
            <Button
              key={r}
              size="sm"
              variant={timeRange === r ? 'primary' : 'secondary'}
              onClick={() => setTimeRange(r)}
            >
              {r === 'all' ? 'All' : r}
            </Button>
          ))}
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setViewMode((v) => (v === 'chart' ? 'table' : 'chart'))}
            aria-pressed={viewMode === 'table'}
          >
            {viewMode === 'chart' ? (
              <>
                <TableIcon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Table</span>
              </>
            ) : (
              <>
                <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Chart</span>
              </>
            )}
          </Button>
          <Button size="sm" variant="secondary" onClick={handleExportCsv}>
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>CSV</span>
          </Button>
        </div>
      </div>

      {viewMode === 'chart' ? (
        <div
          key="chart"
          ref={chartRef}
          role="img"
          aria-label={`${title}. Switch to Table view for accessible tabular data.`}
          className="h-56 w-full"
        />
      ) : (
        <div key="table" className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border bg-surface-muted text-muted-foreground">
                <th className="px-3 py-2 font-semibold">Elapsed Time</th>
                <th className="px-3 py-2 font-semibold">Throughput (reads/min)</th>
                <th className="px-3 py-2 font-semibold">Cumulative Reads</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((pt) => (
                <tr key={pt.timeLabel} className="border-b border-border last:border-none">
                  <td className="px-3 py-1.5 font-mono">{pt.timeLabel}</td>
                  <td className="px-3 py-1.5 font-mono tabular-nums">{pt.readsPerMin.toLocaleString()}</td>
                  <td className="px-3 py-1.5 font-mono tabular-nums">{pt.cumulativeReads.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
