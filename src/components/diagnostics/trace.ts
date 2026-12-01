import { maxContinuousSampleGapMs } from '../../domain/telemetry'
import type { Scale } from '../gauges/scale'
import type { ChannelHistory } from '../../store/useSimulation'

const windowMs = 60_000

export function telemetryTrace(histories: readonly ChannelHistory[], now: number, range?: Scale) {
  const start = now - windowMs
  const values = new Map<number, number | null>()
  for (const history of histories) {
    for (const sample of history) {
      const at = Date.parse(sample.sourceTimestamp ?? sample.receivedTimestamp)
      if (!Number.isFinite(at) || at < start || at > now) continue
      const accepted = values.get(at) ?? null
      const good = sample.quality === 'GOOD' && typeof sample.value === 'number' && Number.isFinite(sample.value)
      // For RMS, only group axes delivered for the same sampling instant.
      values.set(at, good ? Math.max(accepted ?? -Infinity, Number(sample.value)) : accepted)
    }
  }
  const points = [...values].sort(([first], [second]) => first - second)
  const valid = points.filter((point): point is [number, number] => point[1] !== null)
  if (!valid.length) return null
  const readings = valid.map(([, value]) => value)
  const min = Math.min(...readings)
  const max = Math.max(...readings)
  const [lower, upper] = range ?? [min, max]
  const spans: { x: number; y: number; at: number }[][] = []
  for (const [index, [at, value]] of points.entries()) {
    if (value === null) continue
    const latestSpan = spans.at(-1)
    const before = latestSpan?.at(-1)
    const ratio = upper === lower ? 0.5 : Math.max(0, Math.min(1, (value - lower) / (upper - lower)))
    const point = { at, x: 4 + 292 * (at - start) / windowMs, y: 54 - 48 * ratio }
    if (latestSpan && before && at - before.at <= maxContinuousSampleGapMs && points[index - 1]?.[1] !== null) {
      latestSpan.push(point)
      continue
    }
    spans.push([point])
  }
  const path = spans.map((span) => span.map(({ x, y }, index) => `${index === 0 ? 'M' : 'L'}${x},${y}`).join(' ')).join(' ')
  const markers = spans.flatMap((span) => span.length === 1 || span.at(-1)?.at === now ? span.slice(-1) : [])
  return { path, markers, segments: spans.length, min, max, count: valid.length }
}
