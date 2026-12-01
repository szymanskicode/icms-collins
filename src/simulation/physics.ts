import { machineConfigurations } from '../domain/machines'
import type { MachineId, OperatingState } from '../domain/telemetry'
import { cncModel } from './models/cnc'
import { compressorModel } from './models/compressor'
import { pumpModel } from './models/pump'
import { clamp, type Channels, type FaultSettings, type ModelFrame, type ModelInput, type Temperatures } from './models/model'

export type OperatingMode = 'run' | 'idle' | 'stop'
export interface PhysicalState {
  readonly temperatures: Temperatures
  readonly speedRatio: number
  readonly operatingHours: number
  readonly loadedHours: number
  readonly unloadedHours: number
  readonly energyKwh: number
  readonly starts: number
  readonly cycleProgress: number
}

const cnc = machineConfigurations.M01.baseline.values
const pump = machineConfigurations.M02.baseline.values
const compressor = machineConfigurations.M03.baseline.values

const models = {
  M02: { evaluate: pumpModel, temperatures: [pump.motor.temperatureC, pump.pump.temperatureC, pump.fluidTemperatureC] },
  M01: { evaluate: cncModel, temperatures: [cnc.frontSpindle.temperatureC, cnc.rearSpindle.temperatureC, cnc.coolantTemperatureC] },
  M03: { evaluate: compressorModel, temperatures: [compressor.motor.temperatureC, compressor.screwModule.temperatureC, compressor.oilTemperatureC] },
} as const satisfies Record<MachineId, { evaluate(input: ModelInput): ModelFrame; temperatures: Temperatures }>

const operatingTargets: Record<OperatingMode, { ratio: number; state: OperatingState }> = {
  run: { ratio: 1, state: 'RUNNING' },
  idle: { ratio: 0.25, state: 'IDLE' },
  stop: { ratio: 0, state: 'STOPPED' },
}

export function initialPhysics(machineId: MachineId): PhysicalState {
  return {
    temperatures: models[machineId].temperatures, speedRatio: 1, operatingHours: 0,
    loadedHours: 0, unloadedHours: 0, energyKwh: 0, starts: 0, cycleProgress: 0,
  }
}

export function stepPhysics(
  machineId: MachineId, state: PhysicalState, faults: FaultSettings, mode: OperatingMode,
  dtSeconds: number, thermalTauSeconds: number, fluctuation: number,
): { state: PhysicalState; frame: ModelFrame; controller: Channels } {
  const target = operatingTargets[mode]
  const speedDelta = clamp(target.ratio - state.speedRatio, -0.25 * dtSeconds, 0.25 * dtSeconds)
  const speedRatio = state.speedRatio + speedDelta
  const operatingState = speedRatio === target.ratio ? target.state
    : speedRatio < target.ratio ? 'STARTING' : 'STOPPING'
  const frame = models[machineId].evaluate({
    speedRatio, fluctuation, idle: operatingState === 'IDLE',
    severity: (id) => Number(faults[id] ?? 0) / 100,
    binary: (id) => faults[id] === true,
  })

  const alpha = -Math.expm1(-dtSeconds / thermalTauSeconds)
  const [first, second, process] = state.temperatures
  const [firstTarget, secondTarget, processTarget] = frame.temperatureTargets
  const runningHours = speedRatio > 0 ? dtSeconds / 3600 : 0
  const loadedHours = runningHours * (frame.loadedDuty ?? 0)
  const next: PhysicalState = {
    temperatures: [
      first + (firstTarget - first) * alpha,
      second + (secondTarget - second) * alpha,
      process + (processTarget - process) * alpha,
    ],
    speedRatio,
    operatingHours: state.operatingHours + runningHours,
    loadedHours: state.loadedHours + loadedHours,
    unloadedHours: state.unloadedHours + runningHours - loadedHours,
    energyKwh: state.energyKwh + frame.powerKw * runningHours,
    starts: state.starts + Number(state.speedRatio === 0 && speedRatio > 0),
    cycleProgress: state.cycleProgress + (operatingState === 'RUNNING' ? dtSeconds / 60 : 0),
  }
  const controller: Channels = {
    ...frame.controller, operatingState, operatingHours: next.operatingHours, starts: next.starts,
    power: frame.powerKw, energy: next.energyKwh, cycles: Math.floor(next.cycleProgress + 1e-9),
    loadedHours: next.loadedHours, unloadedHours: next.unloadedHours, alarms: '[]',
  }
  return { state: next, frame, controller }
}
