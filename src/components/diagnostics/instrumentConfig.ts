import { machineConfigurations } from '../../domain/machines'
import { demoInputRanges, type MachineId, type MetricId } from '../../domain/telemetry'
import { nominalSignals, type DiagnosticSnapshot } from '../../store/useSimulation'
import type { Scale } from '../gauges/scale'
import type { Signal } from './presentation'

const cnc = machineConfigurations.M01.baseline.values
const compressor = machineConfigurations.M03.baseline.values
const rpmReferences: Record<MachineId, number> = {
  M01: cnc.spindleSpeedRpm,
  M02: machineConfigurations.M02.baseline.values.speedRpm,
  M03: compressor.speedRpm,
}

// Display scales only. Input validation and alarm thresholds are configured separately.
const displayMax: Partial<Record<MetricId | 'rms', number>> = {
  rms: 20, coolantFlow: 20, flow: 160, oilTemperature: 160,
}
const currentDisplayMax: Record<MachineId, number> = { M01: 50, M02: 20, M03: 80 }
const rpmDisplayMax: Record<MachineId, number> = { M01: cnc.maxSpindleSpeedRpm, M02: 2000, M03: 2000 }

export function instrumentScale(machine: MachineId, metric: MetricId | 'rms'): Scale {
  if (metric === 'current') return [0, currentDisplayMax[machine]]
  if (metric === 'speed') return [0, rpmDisplayMax[machine]]
  const range = metric === 'rms' ? undefined : demoInputRanges[metric]
  if (range) return range
  const max = displayMax[metric]
  if (max === undefined) throw new Error(`Missing priority display scale for ${metric}`)
  return [0, max]
}

export function instrumentNominal(
  machine: MachineId, metric: MetricId | 'rms', signal: Signal | undefined, bands: DiagnosticSnapshot['bands'],
): { value: number | undefined; note?: string } {
  if (metric === 'speed') return { value: rpmReferences[machine] }
  const nominal = signal ? nominalSignals[machine][signal] : undefined
  if (machine !== 'M02' || signal !== 'flow' || nominal === undefined) return { value: nominal }
  const band = bands.find(({ configured }) => configured.signal === 'flow')
  if (!band?.effective) return { value: nominal, note: `przy ${rpmReferences.M02} RPM` }
  return { value: nominal * band.effective.levels.WARNING.trigger / band.configured.levels.WARNING.trigger }
}
