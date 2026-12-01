import { machineConfigurations } from '../domain/machines'
import type { MachineId, Measurement, MetricId } from '../domain/telemetry'
import { clamp, type FaultId, type FaultSettings } from './models/model'
import { initialPhysics, stepPhysics, type OperatingMode, type PhysicalState } from './physics'
import { drawSeeded } from './random'
import { sampleMachine } from './sampling'

export const simulationTickMs = 1000
const machineOrder = ['M02', 'M01', 'M03'] as const
const seedOffsets: Record<MachineId, number> = { M01: 0x9e3779b9, M02: 0x85ebca6b, M03: 0xc2b2ae35 }
type Batch = readonly Readonly<Measurement>[]

export type SimulationControl =
  | { id: FaultId; kind: 'severity'; label: string; value: number }
  | { id: FaultId; kind: 'binary'; label: string; value: boolean }

interface SimulationOptions {
  seed?: number
  startTimeMs?: number
  thermalTauSeconds?: number
  historyCapacity?: number
}

interface Runtime {
  physics: PhysicalState
  settings: FaultSettings
  mode: OperatingMode
  seed: number
  frames: Batch[]
  latest: Batch
}

export function createSimulation({
  seed = 42, startTimeMs = 0, thermalTauSeconds = 60, historyCapacity = 300,
}: SimulationOptions = {}) {
  if (!Number.isSafeInteger(seed) || !Number.isSafeInteger(startTimeMs) || Math.abs(startTimeMs) > 8.64e15
    || !Number.isFinite(thermalTauSeconds) || thermalTauSeconds <= 0
    || !Number.isSafeInteger(historyCapacity) || historyCapacity < 1) {
    throw new RangeError('Invalid simulation options')
  }

  function initialize(machineId: MachineId): Runtime {
    return {
      physics: initialPhysics(machineId), settings: {}, mode: 'run',
      seed: (seed ^ seedOffsets[machineId]) >>> 0, frames: [], latest: Object.freeze([]),
    }
  }
  const machines = { M02: initialize('M02'), M01: initialize('M01'), M03: initialize('M03') }
  let ticks = 0

  function advance(count = 1): void {
    if (!Number.isSafeInteger(count) || count < 0 || startTimeMs + (ticks + count) * simulationTickMs > 8.64e15) {
      throw new RangeError('Invalid simulation tick count')
    }
    for (let tick = 0; tick < count; tick++) {
      const timestamp = new Date(startTimeMs + (ticks + 1) * simulationTickMs).toISOString()
      for (const id of machineOrder) {
        const machine = machines[id]
        const [nextSeed, fluctuation] = drawSeeded(machine.seed)
        const elapsedSeconds = simulationTickMs / 1000
        const { state, frame, controller } = stepPhysics(
          id, machine.physics, machine.settings, machine.mode, elapsedSeconds, thermalTauSeconds, fluctuation,
        )
        const { samples, nextSeed: finalSeed } = sampleMachine(id, frame, state.temperatures, controller, timestamp, nextSeed)
        machine.physics = state
        machine.seed = finalSeed
        machine.latest = samples
        machine.frames[ticks % historyCapacity] = samples
      }
      ticks++
    }
  }

  function setFault(machineId: MachineId, faultId: FaultId, value: number | boolean): void {
    const fault = machineConfigurations[machineId].faults.find(({ id }) => id === faultId)
    if (!fault || (fault.kind === 'severity'
      ? typeof value !== 'number' || !Number.isFinite(value)
      : typeof value !== 'boolean')) {
      throw new TypeError('Invalid fault or value for this machine')
    }
    const machine = machines[machineId]
    machine.settings = { ...machine.settings, [faultId]: typeof value === 'number' ? clamp(value, 0, 100) : value }
  }

  function getControls(machineId: MachineId): readonly SimulationControl[] {
    return machineConfigurations[machineId].faults.map((fault) => {
      const value = machines[machineId].settings[fault.id]
      return fault.kind === 'severity' ? { ...fault, value: Number(value ?? 0) } : { ...fault, value: value === true }
    })
  }

  return {
    advance,
    setFault,
    getControls,
    setOperatingMode(machineId: MachineId, mode: OperatingMode) {
      machines[machineId].mode = mode
    },
    resetFaults(machineId: MachineId) {
      machines[machineId].settings = {}
    },
    resetAllFaults() {
      for (const id of machineOrder) machines[id].settings = {}
    },
    getLatest(machineId: MachineId): Batch {
      return machines[machineId].latest
    },
    getHistory(machineId: MachineId, sourceId: string, metricId: MetricId): Batch {
      const frames = machines[machineId].frames
      const firstIndex = frames.length === historyCapacity ? ticks % historyCapacity : 0
      const history: Readonly<Measurement>[] = []
      for (let offset = 0; offset < frames.length; offset++) {
        const frame = frames[(firstIndex + offset) % historyCapacity]
        const sample = frame?.find((reading) => reading.sourceId === sourceId && reading.metricId === metricId)
        if (sample) history.push(sample)
      }
      return history
    },
  }
}

export type Simulation = ReturnType<typeof createSimulation>
