import { telemetrySources } from '../domain/deviceInstances'
import { metricUnits, type MachineId, type Measurement, type MetricId, type OperatingState, type Quality } from '../domain/telemetry'
import { diagnosticTiming, type SignalId } from './config'

interface Channel {
  key: string
  sourceId: string
  componentId: string
  sourceType: Measurement['sourceType']
  metricId: MetricId
}

export interface Reading {
  readonly key: string
  readonly at: number
  readonly sample: Readonly<Measurement>
}

export interface ChannelStatus extends Channel {
  quality: Quality
  current: Reading | null
  lastGood: Reading | null
}

export interface Observation {
  value: number
  at: number
  evidence: readonly Reading[]
  primary: string
}

export const channelKey = (sourceId: string, metricId: string) => `${sourceId}/${metricId}`
export const axes = ['vibrationVelocityRmsX', 'vibrationVelocityRmsY', 'vibrationVelocityRmsZ'] as const

const catalogChannels = telemetrySources.flatMap((source) => source.metrics.map((metricId) => ({
  key: channelKey(source.sourceId, metricId), metricId, machineId: source.machineId,
  sourceId: source.sourceId, componentId: source.componentId, sourceType: source.sourceType,
})))
const operatingStates = new Set<Measurement['value']>(['RUNNING', 'STOPPED', 'STARTING', 'IDLE', 'STOPPING', 'UNKNOWN'])

function validValue(metric: MetricId, value: Measurement['value']): boolean {
  switch (metric) {
    case 'operatingState': return operatingStates.has(value)
    case 'fanState': return typeof value === 'boolean'
    case 'alarms': return typeof value === 'string'
    case 'torque': return typeof value === 'number' && Number.isFinite(value)
    default: return typeof value === 'number' && Number.isFinite(value) && value >= 0
  }
}

export function createChannels(machineId: MachineId) {
  const expected = new Map(catalogChannels.filter((channel) => channel.machineId === machineId).map((channel) => [channel.key, channel]))
  const latest = new Map<string, Reading>()
  const lastGood = new Map<string, Reading>()

  function accept(sample: Readonly<Measurement>, deliveredAt: number): void {
    const key = channelKey(sample.sourceId, sample.metricId)
    const channel = expected.get(key)
    if (!channel || sample.schemaVersion !== 1 || channel.sourceType !== sample.sourceType || channel.componentId !== sample.componentId) return
    const received = Date.parse(sample.receivedTimestamp)
    const at = sample.sourceTimestamp === null ? received : Date.parse(sample.sourceTimestamp)
    if (!Number.isFinite(at) || !Number.isFinite(received) || at > received || received > deliveredAt) return
    const quality = sample.quality === 'GOOD'
      && (sample.unit !== metricUnits[channel.metricId] || !validValue(channel.metricId, sample.value)) ? 'BAD' : sample.quality
    const previous = latest.get(key)
    if (previous && (at < previous.at || Date.parse(previous.sample.receivedTimestamp) > received
      || (at === previous.at && (quality === 'GOOD' || received === Date.parse(previous.sample.receivedTimestamp))))) return

    const reading = Object.freeze({ key, at, sample: Object.freeze({ ...sample, quality }) })
    latest.set(key, reading)
    if (quality === 'GOOD' && deliveredAt - at < diagnosticTiming.staleMs) lastGood.set(key, reading)
  }

  function snapshot(now: number): Map<string, ChannelStatus> {
    const channels = new Map<string, ChannelStatus>()
    for (const [key, channel] of expected) {
      const reading = latest.get(key)
      const age = reading ? now - reading.at : Infinity
      const quality = !reading || reading.sample.quality === 'MISSING' || age >= diagnosticTiming.missingMs ? 'MISSING'
        : age >= diagnosticTiming.staleMs ? 'STALE' : reading.sample.quality
      channels.set(key, { ...channel, quality, current: quality === 'GOOD' ? reading ?? null : null, lastGood: lastGood.get(key) ?? null })
    }
    return channels
  }

  return { accept, snapshot }
}

export function aligned(readings: readonly Reading[]): boolean {
  const times = readings.map(({ at }) => at)
  return Math.max(...times) - Math.min(...times) <= diagnosticTiming.maxGapMs
    && readings.every(({ sample }) => sample.simulated === readings[0]?.sample.simulated)
}

export function observe(value: number, evidence: readonly Reading[], primary: string): Observation {
  return { value, at: Math.min(...evidence.map(({ at }) => at)), evidence, primary }
}

type ChannelMap = ReadonlyMap<string, ChannelStatus>
export type Signals = Partial<Record<SignalId, Observation>>

export function readSignals(machine: MachineId, channels: ChannelMap) {
  const key = (source: string, metric: MetricId) => channelKey(`${machine}:${source}`, metric)
  const read = (source: string, metric: MetricId) => channels.get(key(source, metric))?.current ?? null
  const operating = read('controller', 'operatingState')
  const operatingState = (operating?.sample.value ?? 'UNKNOWN') as OperatingState
  const pressureMetric = machine === 'M02' ? 'dischargePressure' : 'outletPressure'
  const flowMetric = machine === 'M01' ? 'coolantFlow' : 'flow'
  const signals: Signals = {}

  const rawSignals = [
    ['surface1', 'sensor-p1', 'surfaceTemperature'],
    ['surface2', 'sensor-p2', 'surfaceTemperature'],
    ['current', 'controller', 'current'],
    ['pressure', 'sensor-p3', pressureMetric],
    ['flow', machine === 'M01' ? 'sensor-p3' : 'sensor-p4', flowMetric],
    ['oil', 'sensor-p4', 'oilTemperature'],
  ] as const
  for (const [signal, source, metric] of rawSignals) {
    const reading = read(source, metric)
    if (reading && typeof reading.sample.value === 'number') signals[signal] = observe(reading.sample.value, [reading], reading.key)
  }

  for (const [signal, source] of [['vibration1', 'sensor-p1'], ['vibration2', 'sensor-p2']] as const) {
    const readings = axes.map((axis) => read(source, axis)).filter((reading) => reading !== null)
    const newest = Math.max(...readings.map(({ at }) => at))
    const currentAxes = readings.filter(({ at }) => newest - at <= diagnosticTiming.maxGapMs)
      .sort((a, b) => b.at - a.at)
    const coherent = currentAxes.filter(({ sample }) => sample.simulated === currentAxes[0]?.sample.simulated)
    const max = coherent.reduce<Reading | undefined>((best, reading) =>
      !best || Number(reading.sample.value) > Number(best.sample.value) ? reading : best, undefined)
    if (max) {
      // The winning axis must actually advance; cached axes cannot accrue dwell.
      signals[signal] = { value: Number(max.sample.value), at: max.at, primary: max.key, evidence: coherent }
    }
  }

  const required = ['controller/operatingState', 'controller/speed', 'controller/current']
  for (const source of ['sensor-p1', 'sensor-p2']) {
    for (const metric of [...axes, 'surfaceTemperature']) required.push(`${source}/${metric}`)
  }
  if (machine === 'M01') required.push('sensor-p3/coolantFlow')
  if (machine === 'M02') required.push('sensor-p3/dischargePressure', 'sensor-p4/flow')
  if (machine === 'M03') required.push('sensor-p3/outletPressure', 'sensor-p4/oilTemperature', 'controller/loadedHours', 'controller/unloadedHours')

  return {
    signals, read, operating, operatingState,
    required: required.map((channel) => `${machine}:${channel}`),
    speed: read('controller', 'speed'),
    load: read('controller', 'load'),
  }
}

export type SignalInputs = ReturnType<typeof readSignals>
