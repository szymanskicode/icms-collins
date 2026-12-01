import { useEffect, useState } from 'react'
import type { MachineId, MetricId } from '../domain/telemetry'
import { createDiagnosticEngine, type DiagnosticSnapshot } from '../diagnostics/engine'
import { createSimulation, simulationTickMs, type Simulation, type SimulationControl } from '../simulation/engine'
import { createNetworkTransport } from '../communication/networkTransport'
import type { NetworkChange } from '../communication/networkState'
import { networkCells } from '../domain/network'

export type { SimulationControl }
export type { DiagnosticSnapshot }
export { nominalSignals } from '../diagnostics/config'
export type FaultChange = (id: SimulationControl['id'], value: number | boolean) => void
export type { ChannelHistory, NetworkSnapshot } from '../communication/networkTransport'
export { cellFaultLabels, serviceCheck, serviceLabels } from '../communication/networkState'
export type { CellFault, NetworkChange, ServiceCheck } from '../communication/networkState'
export type AlarmHistory = Readonly<Record<MachineId, readonly DiagnosticSnapshot['alarms'][number][]>>

function createRun(startTimeMs: number) {
  const simulation = createSimulation({ startTimeMs })
  const diagnostics = createDiagnosticEngine()
  const transport = createNetworkTransport(startTimeMs)
  let now = startTimeMs
  let results = diagnostics.evaluate(now)
  let alarms: AlarmHistory = { M01: [], M02: [], M03: [] }

  function readFrame() {
    return { results, alarms, network: transport.snapshot(), elapsedSeconds: (now - startTimeMs) / 1000 }
  }

  return {
    simulation, readFrame, transport,
    advance() {
      simulation.advance()
      now += simulationTickMs
      const delivered = transport.advance(now, networkCells.flatMap((id) => simulation.getLatest(id)))
      results = diagnostics.evaluate(now, delivered)
      for (const id of networkCells) {
        const previous = alarms[id]
        const additions = results[id].alarms.filter((alarm) =>
          !previous.some((entry) => entry.id === alarm.id && entry.activatedAt === alarm.activatedAt))
        if (additions.length) alarms = { ...alarms, [id]: [...additions, ...previous].slice(0, 20) }
      }
      return readFrame()
    },
    acknowledge(machineId: MachineId, alarmId: string) {
      if (diagnostics.acknowledge(machineId, alarmId)) results = diagnostics.evaluate(now)
      return readFrame()
    },
  }
}

function readControls(simulation: Simulation) {
  return {
    M01: simulation.getControls('M01'),
    M02: simulation.getControls('M02'),
    M03: simulation.getControls('M03'),
  }
}

export function useSimulation(machineId: MachineId) {
  const [run] = useState(() => createRun(Date.now()))
  const { simulation } = run
  const [controls, setControls] = useState(() => readControls(simulation))
  const [frame, setFrame] = useState(run.readFrame)
  const [running, setRunning] = useState(true)

  useEffect(() => {
    if (!running) return
    const timer = window.setInterval(() => {
      setFrame(run.advance())
    }, simulationTickMs)
    return () => window.clearInterval(timer)
  }, [running, run])

  const setFault: FaultChange = (id, value) => {
    simulation.setFault(machineId, id, value)
    setControls(readControls(simulation))
  }

  return {
    controls: controls[machineId], elapsedSeconds: frame.elapsedSeconds, results: frame.results, running, setFault,
    alarmHistory: frame.alarms[machineId],
    getHistory: (sourceId: string, metricId: MetricId) => run.transport.getHistory(machineId, sourceId, metricId),
    network: frame.network,
    setNetworkEnabled(enabled: boolean) {
      run.transport.setEnabled(enabled)
      setFrame(run.readFrame())
    },
    changeNetwork(change: NetworkChange) {
      run.transport.change(change)
      setFrame(run.readFrame())
    },
    acknowledge: (alarmId: string) => setFrame(run.acknowledge(machineId, alarmId)),
    toggleRunning: () => setRunning((active) => !active),
    resetMachine() {
      simulation.resetFaults(machineId)
      setControls(readControls(simulation))
    },
    resetAll() {
      simulation.resetAllFaults()
      setControls(readControls(simulation))
    },
  }
}
