import { schematics } from '../../assets/schematics'
import { telemetrySources, type IoLinkPort } from '../../domain/deviceInstances'
import type { Machine } from '../../store/dashboard'
import type { DiagnosticSnapshot, FaultChange, NetworkChange, NetworkSnapshot, SimulationControl } from '../../store/useSimulation'
import { NetworkPanel } from '../network/NetworkPanel'
import { DeviceHotspot } from '../info/DeviceInformation'
import { measuredRotationText, SchematicMotion } from './SchematicMotion'

type WorkbenchProps = {
  machine: Machine
  network: NetworkSnapshot
  onNetworkChange: (change: NetworkChange) => void
  information: boolean
  controls: readonly SimulationControl[]
  onFaultChange: FaultChange
  onResetMachine: () => void
  elapsedSeconds: number
  evidenceSources: readonly string[]
  onClearEvidence: () => void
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
  machine, network, onNetworkChange, information, controls, onFaultChange, onResetMachine, elapsedSeconds, evidenceSources, onClearEvidence, result, running,
}: WorkbenchProps) {
  const sources = telemetrySources.filter(({ machineId, metrics }) => machineId === machine.id && metrics.length > 0)
  const hasEvidence = sources.some(({ sourceId }) => evidenceSources.includes(sourceId))
  const speed = result.data.channels.find(({ metricId, sourceId }) => metricId === 'speed'
    && sourceId === `${machine.id}:controller`)?.current?.sample.value
  const rpm = typeof speed === 'number' ? speed : null

  return (
    <div className="stack">
      <section className="panel" aria-labelledby="faults-title">
        <div className="panel-header">
          <h2 id="faults-title">Symulacja usterek</h2>
          <button type="button" onClick={onResetMachine}>Resetuj usterki maszyny</button>
        </div>
        <p className="muted" id="simulation-clock">Czas symulacji {elapsedSeconds} s · Pomiary syntetyczne</p>
        <div className="fault-controls">
          {controls.map((control) => control.kind === 'severity' ? (
            <label className="fault-range" key={control.id}>
              <span>{control.label}</span>
              <span aria-hidden="true">{control.value}%</span>
              <input
                type="range" min="0" max="100" step="1" value={control.value}
                aria-valuetext={`${control.value}%`}
                onChange={(event) => onFaultChange(control.id, event.currentTarget.valueAsNumber)}
              />
            </label>
          ) : (
            <label className="fault-checkbox" key={control.id}>
              <input type="checkbox" checked={control.value} onChange={(event) => onFaultChange(control.id, event.currentTarget.checked)} />
              {control.label}
            </label>
          ))}
        </div>
      </section>
      <section className="panel" aria-labelledby="schematic-title">
        <div className="panel-header">
          <h2 id="schematic-title">Wizualizacja układu</h2>
          <span className="machine-id">{machine.id}</span>
        </div>
        {information && <p className="device-hint">Wskaż urządzenie lub ustaw na nim fokus. Kliknij, aby przypiąć kartę.</p>}
        <figure>
          <div className="schematic">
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
                  key={sourceId} className="schematic-point" decorative style={{ left: `${left}%`, top: `${top}%` }}
                  highlighted={evidenceSources.includes(sourceId)}>P{port.number}</DeviceHotspot>
              })}
            </div>
          </div>
          <figcaption className="schematic-caption" data-info-context>
            <span>{machine.name} · schemat poglądowy</span><span>{measuredRotationText(rpm)}</span>
          </figcaption>
        </figure>
        <ul className="sensor-list" aria-label="Źródła pomiarów">
          {sources.map(({ sourceId, sourceType, port, placement }) => (
            <li key={sourceId} data-highlight={evidenceSources.includes(sourceId)}>
              {port ? <strong>P{port.number}</strong> : (
                <DeviceHotspot identity={{ instanceId: sourceId }} label={`Sterownik ${sourceType} ${machine.id}`}><strong>{sourceType}</strong></DeviceHotspot>
              )} <span data-info-context>{placement}</span>
              {evidenceSources.includes(sourceId) && <span> · dowód</span>}
            </li>
          ))}
        </ul>
        {hasEvidence && <button type="button" onClick={onClearEvidence}>Usuń wyróżnienie dowodów</button>}
        <ol className="signal-path" aria-label="Koncepcyjna ścieżka pomiarów">
          <li><DeviceHotspot identity={{ modelId: 'IO-Link' }} label="IO-Link">Czujniki IO-Link</DeviceHotspot></li>
          <li><DeviceHotspot identity={{ instanceId: `${machine.id}:cmtk` }} label={`Balluff BAV002N ${machine.id}`}>Balluff BAV002N</DeviceHotspot></li>
          <li><DeviceHotspot identity={{ instanceId: 'OT:server' }} label="Serwer diagnostyczny">Serwer diagnostyczny</DeviceHotspot></li>
        </ol>
      </section>
      {network.state.enabled && <NetworkPanel initialCell={machine.id} snapshot={network} onChange={onNetworkChange} />}
    </div>
  )
}
