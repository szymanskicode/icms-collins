import type { MachineId } from '../domain/telemetry'
import { diagnosticTiming, nominalSignals, pumpReferenceRpm, type SignalId } from './config'
import { aligned, type Observation, type Reading, type SignalInputs, type Signals } from './observations'
import { appendContinuous } from './temporal'

interface Point {
  at: number
  observation: Observation
  speed: Reading
  load: number | null
  axes: string
}

export interface Trend {
  signal: SignalId
  slopePerMinute: number
  deviation: number
  from: number
  to: number
  deteriorating: boolean
  evidence: readonly Reading[]
}

type TrendCriteria = readonly [slopePerMinute: number, deviation: number, direction: 'high' | 'low' | 'both']
const criteria: Partial<Record<SignalId, TrendCriteria>> = {
  vibration1: [0.35, 0.6, 'high'], vibration2: [0.35, 0.6, 'high'],
  surface1: [2, 4, 'high'], surface2: [2, 4, 'high'],
  flow: [3, 2, 'low'], pressure: [0.15, 0.3, 'both'], oil: [2, 4, 'high'],
}

function slope(points: readonly Point[], first: Point): number {
  const meanTime = points.reduce((sum, { at }) => sum + (at - first.at) / 60_000, 0) / points.length
  const meanValue = points.reduce((sum, { observation }) => sum + observation.value, 0) / points.length
  let variance = 0
  let covariance = 0
  for (const { at, observation } of points) {
    const time = (at - first.at) / 60_000 - meanTime
    variance += time ** 2
    covariance += time * (observation.value - meanValue)
  }
  return covariance / variance
}

function comparable(first: Point, next: Point, compareSpeed: boolean): boolean {
  return first.axes === next.axes && first.speed.sample.simulated === next.speed.sample.simulated
    && (!compareSpeed || Math.abs(Number(next.speed.sample.value) - Number(first.speed.sample.value)) <= Number(first.speed.sample.value) * 0.05)
    && (first.load === null || (next.load !== null && Math.abs(next.load - first.load) <= 10))
}

function primaryEvidence(point: Point): Reading[] {
  return [...point.observation.evidence.filter(({ key }) => key === point.observation.primary), point.speed]
}

export function createTrendAnalysis(machine: MachineId) {
  const histories = new Map<SignalId, Point[]>()
  const speedHistories = new Map<SignalId, Point[]>()
  const fluctuationHistories = new Map<'pressure' | 'flow', Point[]>()

  function update(inputs: SignalInputs, signals: Signals, now: number): void {
    for (const signal of Object.keys(criteria) as SignalId[]) {
      const observation = signals[signal]
      const series = histories.get(signal) ?? []
      const speedSeries = speedHistories.get(signal) ?? []
      const point = makePoint(inputs, observation)
      const first = series[0]
      const last = series.at(-1)
      const nominal = target(signal, point)
      const tolerance = criteria[signal]?.[1] ?? Infinity
      // Segment an observed return toward nominal across a discrete process change.
      if (point && first && (!comparable(first, point, true)
        || (last && nominal !== undefined && Math.abs(last.observation.value - nominal) - Math.abs(point.observation.value - nominal) >= tolerance))) {
        series.length = 0
      }
      appendContinuous(series, point, now, diagnosticTiming.trendWindowMs)
      histories.set(signal, series)

      if (machine === 'M02' && (signal === 'flow' || signal === 'pressure')) {
        const fluctuations = fluctuationHistories.get(signal) ?? []
        if (point && fluctuations[0] && !comparable(fluctuations[0], point, true)) fluctuations.length = 0
        appendContinuous(fluctuations, point, now, 15_000)
        fluctuationHistories.set(signal, fluctuations)
      }

      if (signal === 'vibration1' || signal === 'vibration2') {
        if (point && speedSeries[0] && !comparable(speedSeries[0], point, false)) speedSeries.length = 0
        appendContinuous(speedSeries, point, now, diagnosticTiming.trendWindowMs)
        speedHistories.set(signal, speedSeries)
      }
    }
  }

  function makePoint(inputs: SignalInputs, observation: Observation | undefined): Point | undefined {
    if (!observation || !inputs.speed || !inputs.operating || inputs.operatingState !== 'RUNNING'
      || Number(inputs.speed.sample.value) <= 0 || (machine === 'M01' && !inputs.load)) return
    const readings = [...observation.evidence, inputs.speed, inputs.operating]
    if (machine === 'M01' && inputs.load) readings.push(inputs.load)
    if (!aligned(readings)) return
    return {
      at: Math.min(...readings.map(({ at }) => at)), observation, speed: inputs.speed,
      load: machine === 'M01' ? Number(inputs.load?.sample.value) : null,
      axes: observation.evidence.map(({ key }) => key).sort().join(','),
    }
  }

  function target(signal: SignalId, point: Point | undefined): number | undefined {
    const nominal = nominalSignals[machine][signal]
    return point && nominal !== undefined && machine === 'M02' && signal === 'flow'
      ? nominal * Number(point.speed.sample.value) / pumpReferenceRpm : nominal
  }

  return {
    update,
    reset() {
      histories.clear()
      speedHistories.clear()
      fluctuationHistories.clear()
    },
    trends(): Trend[] {
      const trends: Trend[] = []
      for (const [signal, points] of histories) {
        const first = points[0]
        const last = points.at(-1)
        const limits = criteria[signal]
        const nominal = target(signal, last)
        if (!first || !last || !limits || nominal === undefined || last.at - first.at < diagnosticTiming.minTrendMs) continue
        const [minSlope, minDeviation, direction] = limits
        const rate = slope(points, first)
        const deviation = last.observation.value - nominal
        const change = last.observation.value - first.observation.value
        const deteriorating = (direction !== 'low' && rate >= minSlope && deviation >= minDeviation && change >= minDeviation / 2)
          || (direction !== 'high' && rate <= -minSlope && deviation <= -minDeviation && change <= -minDeviation / 2)
        trends.push({
          signal, slopePerMinute: rate, deviation, from: first.at, to: last.at, deteriorating,
          evidence: [...primaryEvidence(first), ...primaryEvidence(last)],
        })
      }
      return trends
    },
    fluctuation(signal: 'pressure' | 'flow', minimumRange: number): readonly Reading[] {
      const points = fluctuationHistories.get(signal) ?? []
      const last = points.at(-1)
      if (!last || !points[0] || last.at - points[0].at < diagnosticTiming.minFluctuationMs) return []
      let minimum = last
      let maximum = last
      let previous: Point | undefined
      let sign = 0
      let reversals = 0
      for (const point of points) {
        if (point.observation.value < minimum.observation.value) minimum = point
        if (point.observation.value > maximum.observation.value) maximum = point
        const change = previous ? point.observation.value - previous.observation.value : 0
        if (Math.abs(change) >= minimumRange / 4) {
          if (sign && Math.sign(change) !== sign) reversals++
          sign = Math.sign(change)
        }
        previous = point
      }
      return reversals >= 2 && maximum.observation.value - minimum.observation.value >= minimumRange
        ? [...primaryEvidence(minimum), ...primaryEvidence(maximum)] : []
    },
    speedDependence(signal: 'vibration1' | 'vibration2'): readonly Reading[] {
      const points = speedHistories.get(signal) ?? []
      const speeds = points.map(({ speed }) => Number(speed.sample.value))
      const minimum = Math.min(...speeds)
      const maximum = Math.max(...speeds)
      if (points.length < 6 || maximum < minimum * 1.2) return []
      const low = points.filter(({ speed }) => Number(speed.sample.value) <= minimum * 1.05)
      const high = points.filter(({ speed }) => Number(speed.sample.value) >= maximum * 0.95)
      const average = (group: readonly Point[]) => group.reduce((sum, point) => sum + point.observation.value, 0) / group.length
      if (low.length < 3 || high.length < 3 || average(high) - average(low) < 0.8) return []
      return [...low.slice(-3), ...high.slice(-3)].flatMap(primaryEvidence)
    },
  }
}

export type TrendAnalysis = ReturnType<typeof createTrendAnalysis>
