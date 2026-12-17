import { schematics } from '../../assets/schematics'
import { telemetrySources, type IoLinkPort } from '../../domain/deviceInstances'
import type { Machine } from '../../store/dashboard'
import type { DiagnosticSnapshot, FaultChange, SimulationControl } from '../../store/useSimulation'
import { DeviceHotspot } from '../info/DeviceInformation'
import { CellWiring } from './CellWiring'
import { FaultControls } from './FaultControls'
import { measuredRotationText, SchematicMotion } from './SchematicMotion'

type WorkbenchProps = {
  machine: Machine
  controls: readonly SimulationControl[]
  onFaultChange: FaultChange
  onResetMachine: () => void
  elapsedSeconds: number
  result: DiagnosticSnapshot
  running: boolean
}

// Points refer to the existing schematic artwork, in percentages of its view box.
const markers: Record<Machine['id'], Partial<Record<IoLinkPort, readonly [number, number]>>> = {
  M01: { 1: [42, 54], 2: [42, 36], 3: [56, 64] },
  M02: { 1: [34, 48], 2: [69, 54], 3: [67, 25], 4: [84, 55] },
  M03: { 1: [28, 49], 2: [45, 50], 3: [78, 40], 4: [62, 69] },
}

export function Workbench({
  machine, controls, onFaultChange, onResetMachine, elapsedSeconds, result, running,
}: WorkbenchProps) {
  const sources = telemetrySources.filter(({ machineId, metrics }) => machineId === machine.id && metrics.length > 0)
  const speed = result.data.channels.find(({ metricId, sourceId }) => metricId === 'speed'
    && sourceId === `${machine.id}:controller`)?.current?.sample.value
  const rpm = typeof speed === 'number' ? speed : null

  return (
    <section className="panel" aria-labelledby="schematic-title">
      <div className="panel-header">
        <h2 id="schematic-title">Wizualizacja układu</h2>
        <span className="machine-label">{machine.id}</span>
      </div>
      <p className="device-hint">Wskaż urządzenie lub ustaw na nim fokus. Kliknij, aby przypiąć kartę.</p>
      <figure>
        <div className="schematic">
          <FaultControls key={machine.id} controls={controls} onFaultChange={onFaultChange} onResetMachine={onResetMachine} />
          <div className="schematic-frame">
            <DeviceHotspot identity={{ instanceId: `${machine.id}:machine` }} label={machine.name} className="schematic-machine">
              <img src={schematics[machine.id]} alt="" />
            </DeviceHotspot>
            <SchematicMotion id={machine.id} rpm={rpm} running={running} />
            {sources.map(({ port, sourceId, modelId, placement }) => {
              if (!port) return null
              const position = markers[machine.id][port.number]
              if (!position) return null
              const [left, top] = position
              return <DeviceHotspot identity={{ instanceId: sourceId }} label={`P${port.number} ${modelId} · ${placement}`}
                key={sourceId} className="schematic-point" decorative style={{ left: `${left}%`, top: `${top}%` }}>P{port.number}</DeviceHotspot>
            })}
          </div>
        </div>
        <figcaption className="schematic-caption" data-info-context>
          <span>{machine.name} · schemat poglądowy</span><span>{measuredRotationText(rpm)}</span>
        </figcaption>
      </figure>
      <p className="muted simulation-clock" id="simulation-clock">Czas symulacji {elapsedSeconds} s · Pomiary syntetyczne</p>
      <CellWiring machineId={machine.id} />
    </section>
  )
}
