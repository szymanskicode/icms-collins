import { machineConfigurations } from '../domain/machines'
import { maxContinuousSampleGapMs, type MachineId } from '../domain/telemetry'

export type SignalId = 'vibration1' | 'vibration2' | 'surface1' | 'surface2' | 'current' | 'flow' | 'pressure' | 'oil' | 'duty'
export type Direction = 'high' | 'low'
export type Level = 'WARNING' | 'ALARM'
export type Group = 'mechanical' | 'electrical' | 'process'

export interface Limits {
  trigger: number
  clear: number
  dwellMs: number
  recoveryMs: number
}

export interface Band {
  signal: SignalId
  group: Group
  direction: Direction
  runningOnly: boolean
  levels: Record<Level, Limits>
}

export const diagnosticTiming = {
  staleMs: 3000,
  missingMs: 10_000,
  maxGapMs: maxContinuousSampleGapMs,
  dutyWindowMs: 60_000,
  trendWindowMs: 60_000,
  minTrendMs: 20_000,
  minFluctuationMs: 10_000,
} as const

// Reference current assumptions for the demonstrator, separate from baseline current and shaft power.
export const demoRatedCurrentA = { M01: 28, M02: 10, M03: 42 } as const satisfies Record<MachineId, number>
export const healthWeights = { mechanical: 0.45, electrical: 0.25, process: 0.30 } as const satisfies Record<Group, number>

export function diagnosticBands(machine: MachineId, ratedCurrentA: number | null): Band[] {
  const vibration = machine === 'M01' ? [2.8, 2.4, 4.5, 4] as const : [4.5, 4, 7.1, 6.5] as const
  const bands = [
    band('vibration1', 'mechanical', 'high', vibration),
    band('vibration2', 'mechanical', 'high', vibration),
    band('surface1', 'mechanical', 'high', [55, 52, 65, 60]),
    band('surface2', 'mechanical', 'high', [55, 52, 65, 60]),
  ]
  if (ratedCurrentA !== null) {
    const currentAt = (ratio: number) => Number((ratedCurrentA * ratio).toPrecision(12))
    bands.push(band('current', 'electrical', 'high', [ratedCurrentA, currentAt(0.95), currentAt(1.15), currentAt(1.10)]))
  }
  switch (machine) {
    case 'M01':
      bands.push(band('flow', 'process', 'low', [9, 10, 6, 7], true))
      break
    case 'M02':
      bands.push(
        band('flow', 'process', 'low', [96, 102, 72, 80], true),
        band('pressure', 'process', 'low', [3.5, 3.7, 2.5, 2.8], true),
        band('pressure', 'process', 'high', [5, 4.8, 6, 5.7]),
      )
      break
    case 'M03':
      bands.push(
        band('pressure', 'process', 'low', [7, 7.2, 6, 6.3], true),
        band('pressure', 'process', 'high', [9, 8.8, 10, 9.7]),
        band('oil', 'process', 'high', [95, 92, 105, 100]),
        band('duty', 'process', 'high', [80, 75, 95, 90], true),
      )
  }
  return bands
}

type BandPoints = readonly [warning: number, warningClear: number, alarm: number, alarmClear: number]

function band(signal: SignalId, group: Group, direction: Direction, points: BandPoints, runningOnly = false): Band {
  const [warning, warningClear, alarm, alarmClear] = points
  return {
    signal, group, direction, runningOnly,
    levels: {
      WARNING: { trigger: warning, clear: warningClear, dwellMs: 5000, recoveryMs: 10_000 },
      ALARM: { trigger: alarm, clear: alarmClear, dwellMs: 3000, recoveryMs: 10_000 },
    },
  }
}

const cnc = machineConfigurations.M01.baseline.values
const pump = machineConfigurations.M02.baseline.values
const compressor = machineConfigurations.M03.baseline.values
export const pumpReferenceRpm = pump.speedRpm

export const nominalSignals: Record<MachineId, Partial<Record<SignalId, number>>> = {
  M01: {
    vibration1: cnc.frontSpindle.vibrationMmPerSecRms, vibration2: cnc.rearSpindle.vibrationMmPerSecRms,
    surface1: cnc.frontSpindle.temperatureC, surface2: cnc.rearSpindle.temperatureC, flow: cnc.coolantFlowLitresPerMinute,
  },
  M02: {
    vibration1: pump.motor.vibrationMmPerSecRms, vibration2: pump.pump.vibrationMmPerSecRms,
    surface1: pump.motor.temperatureC, surface2: pump.pump.temperatureC, flow: pump.flowLitresPerMinute,
    current: pump.currentA, pressure: pump.dischargePressureBar,
  },
  M03: {
    vibration1: compressor.motor.vibrationMmPerSecRms, vibration2: compressor.screwModule.vibrationMmPerSecRms,
    surface1: compressor.motor.temperatureC, surface2: compressor.screwModule.temperatureC,
    pressure: compressor.outletPressureBar, oil: compressor.oilTemperatureC,
    current: compressor.loadedCurrentA, duty: compressor.loadedDutyPercent,
  },
}
