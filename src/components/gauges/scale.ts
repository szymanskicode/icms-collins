export type Scale = readonly [min: number, max: number]

export interface Threshold {
  direction: 'low' | 'high'
  warning: number
  alarm: number
}

export type GaugeBand = 'INFO' | 'NORMAL' | 'WARNING' | 'ALARM'

export function bandAt(value: number, thresholds: readonly Threshold[]): GaugeBand {
  if (!thresholds.length) return 'INFO'
  if (thresholds.some(({ direction, alarm }) => direction === 'low' ? value <= alarm : value >= alarm)) return 'ALARM'
  if (thresholds.some(({ direction, warning }) => direction === 'low' ? value <= warning : value >= warning)) return 'WARNING'
  return 'NORMAL'
}

export function scaleBands([min, max]: Scale, thresholds: readonly Threshold[]) {
  const limits = [...new Set(thresholds.flatMap(({ warning, alarm }) => [warning, alarm]))]
    .filter((limit) => limit > min && limit < max).sort((a, b) => a - b)
  const boundaries = [min, ...limits, max]
  return boundaries.slice(1).map((end, index) => {
    const start = boundaries[index] ?? min
    return { start, end, band: bandAt((start + end) / 2, thresholds) }
  })
}

export function needleAngle(value: number, [min, max]: Scale): number {
  const ratio = (value - min) / (max - min)
  return -135 + 270 * Math.max(0, Math.min(1, ratio))
}

export const gaugeCenter = { x: 64, y: 64 }

export function gaugePoint(angle: number, radius: number) {
  const radians = angle * Math.PI / 180
  return [gaugeCenter.x + radius * Math.sin(radians), gaugeCenter.y - radius * Math.cos(radians)]
}

export function arcPath(start: number, end: number, radius: number): string {
  const [x0, y0] = gaugePoint(start, radius)
  const [x1, y1] = gaugePoint(end, radius)
  return `M${x0},${y0} A${radius},${radius} 0 ${end - start > 180 ? 1 : 0} 1 ${x1},${y1}`
}
