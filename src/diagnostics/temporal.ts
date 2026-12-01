import { diagnosticTiming, type Band, type Direction, type Level, type Limits } from './config'
import { aligned, observe, type Observation, type Reading, type SignalInputs } from './observations'

export interface ActiveAlarm {
  readonly id: string
  readonly signal: Band['signal']
  readonly direction: Direction
  readonly level: Level
  readonly activatedAt: number
  readonly verified: boolean
  readonly acknowledged: boolean
  readonly evidence: readonly Reading[]
}

interface Streak { began: number; last: number; simulated: boolean }
interface Tier {
  streak: Streak | null
  active: ActiveAlarm | null
  anchors: Set<string>
}

export const levels = ['WARNING', 'ALARM'] as const
export const bandId = ({ signal, direction }: Band) => `${signal}:${direction}`

export function newTier(): Tier {
  return { streak: null, active: null, anchors: new Set() }
}

export function exceeds(value: number, threshold: number, direction: Direction): boolean {
  return direction === 'high' ? value >= threshold : value <= threshold
}

function updateStreak(previous: Streak | null, at: number, now: number, simulated: boolean): Streak | null {
  if (now - at > diagnosticTiming.maxGapMs) return null
  if (!previous || simulated !== previous.simulated || at - previous.last > diagnosticTiming.maxGapMs) {
    return { began: at, last: at, simulated }
  }
  return at > previous.last ? { ...previous, last: at } : previous
}

export function updateTier(tier: Tier, band: Band, level: Level, limits: Limits, observation: Observation | undefined, now: number): void {
  if (!observation) {
    tier.streak = null
    if (tier.active?.verified) tier.active = { ...tier.active, verified: false }
    return
  }
  const { value, at, primary, evidence } = observation
  const simulated = evidence[0]?.sample.simulated ?? true
  const triggered = exceeds(value, limits.trigger, band.direction)
  if (!tier.active) {
    tier.streak = triggered ? updateStreak(tier.streak, at, now, simulated) : null
    if (tier.streak && tier.streak.last - tier.streak.began >= limits.dwellMs) {
      tier.active = {
        id: `${bandId(band)}:${level}`, signal: band.signal, direction: band.direction, level,
        activatedAt: now, verified: true, acknowledged: false, evidence,
      }
      tier.anchors.add(primary)
      tier.streak = null
    }
    return
  }
  const anchorTimes = [...tier.anchors].map((anchor) => evidence.find(({ key }) => key === anchor)?.at)
  if (!triggered && anchorTimes.some((time) => time === undefined)) {
    tier.active = { ...tier.active, verified: false }
    tier.streak = null
    return
  }
  const recovering = exceeds(value, limits.clear, band.direction === 'high' ? 'low' : 'high')
  if (!recovering) {
    tier.streak = null
    if (triggered) tier.anchors.add(primary)
    if (triggered || tier.active.verified) tier.active = { ...tier.active, verified: true, evidence }
    return
  }
  // An axis still at a cached timestamp cannot advance the recovery of its own alarm.
  tier.streak = updateStreak(tier.streak, Math.min(at, ...anchorTimes.map((time) => time ?? at)), now, simulated)
  if (tier.streak && tier.streak.last - tier.streak.began >= limits.recoveryMs) {
    tier.active = null
    tier.anchors.clear()
    tier.streak = null
  }
}

interface Timed { at: number }

export function appendContinuous<T extends Timed>(points: T[], point: T | undefined, now: number, window: number): void {
  if (!point || now - point.at > diagnosticTiming.maxGapMs) {
    points.length = 0
    return
  }
  const last = points.at(-1)
  if (last && point.at <= last.at) return
  if (last && point.at - last.at > diagnosticTiming.maxGapMs) points.length = 0
  points.push(point)
  while (points[0] && (point.at - points[0].at > window || points.length > 300)) points.shift()
}

interface Counters extends Timed {
  loaded: Reading
  unloaded: Reading
}

export function updateDuty(points: Counters[], inputs: SignalInputs, now: number): Observation | undefined {
  const loaded = inputs.read('controller', 'loadedHours')
  const unloaded = inputs.read('controller', 'unloadedHours')
  if (!loaded || !unloaded || !inputs.operating || inputs.operatingState !== 'RUNNING'
    || !aligned([loaded, unloaded, inputs.operating])) {
    points.length = 0
    return
  }
  const previous = points.at(-1)
  const loadedValue = Number(loaded.sample.value)
  const unloadedValue = Number(unloaded.sample.value)
  if (loadedValue < 0 || unloadedValue < 0
    || (previous && (loadedValue < Number(previous.loaded.sample.value) || unloadedValue < Number(previous.unloaded.sample.value)
      || loaded.sample.simulated !== previous.loaded.sample.simulated))) points.length = 0
  const at = Math.min(loaded.at, unloaded.at, inputs.operating.at)
  appendContinuous(points, { at, loaded, unloaded }, now, diagnosticTiming.dutyWindowMs + diagnosticTiming.maxGapMs)
  const first = points[0]
  if (!first || at - first.at < diagnosticTiming.dutyWindowMs || loadedValue < 0 || unloadedValue < 0) return
  const deltaLoaded = loadedValue - Number(first.loaded.sample.value)
  const total = deltaLoaded + (unloadedValue - Number(first.unloaded.sample.value))
  const elapsedHours = (at - first.at) / 3_600_000
  if (total < 0.9 * elapsedHours || total > 1.1 * elapsedHours) {
    points.length = 0
    return
  }
  const observation = observe(Number((100 * deltaLoaded / total).toFixed(8)), [loaded, unloaded, inputs.operating], loaded.key)
  return { ...observation, evidence: [...observation.evidence, first.loaded, first.unloaded] }
}

export type DutyHistory = Parameters<typeof updateDuty>[0]
