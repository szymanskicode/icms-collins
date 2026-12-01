import type { machineConfigurations } from '../../domain/machines'
import type { MachineId, MetricId } from '../../domain/telemetry'

type FaultDefinition = (typeof machineConfigurations)[MachineId]['faults'][number]
export type SeverityFaultId = Extract<FaultDefinition, { kind: 'severity' }>['id']
export type BinaryFaultId = Extract<FaultDefinition, { kind: 'binary' }>['id']
export type FaultId = SeverityFaultId | BinaryFaultId
export type FaultSettings = Readonly<Partial<Record<FaultId, number | boolean>>>

export type Temperatures = readonly [firstSurface: number, secondSurface: number, process: number]
export type Channels = Partial<Record<MetricId, number | boolean | string>>

export interface ModelInput {
  speedRatio: number
  idle: boolean
  severity(id: SeverityFaultId): number
  binary(id: BinaryFaultId): boolean
  fluctuation: number
}

export interface ModelFrame {
  temperatureTargets: Temperatures
  vibration: readonly [firstSurfaceRms: number, secondSurfaceRms: number]
  process: Channels
  controller: Channels
  powerKw: number
  loadedDuty?: number
}

export const ambientTemperatureC = 25

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function runningTemperature(target: number, activity: number): number {
  return ambientTemperatureC + (target - ambientTemperatureC) * activity
}
