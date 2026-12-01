import { useState } from 'react'
import { cellTopology, demoMqttTopic, ioLinkPorts, localSwitchPorts, networkCells } from '../../domain/network'
import type { IoLinkPort } from '../../domain/deviceInstances'
import type { MachineId, MetricId } from '../../domain/telemetry'
import { cellFaultLabels, serviceCheck, serviceLabels, type CellFault, type NetworkChange, type NetworkSnapshot, type ServiceCheck } from '../../store/useSimulation'
import { measurementText, metricLabels, qualityLabels, timeText } from '../telemetryLabels'
import { NetworkTopology, pathLabels } from './NetworkTopology'

const mainFaults = ['mqttSession', 'opcUnavailable', 'nat', 'localSwitch', 'wanUplink'] as const satisfies readonly CellFault[]
const extraFaults = (Object.keys(cellFaultLabels) as CellFault[]).filter((fault) => !mainFaults.some((main) => main === fault))

interface NetworkPanelProps {
  initialCell: MachineId
  snapshot: NetworkSnapshot
  onChange: (change: NetworkChange) => void
}

function ServiceControls({ cell, snapshot }: { cell: MachineId; snapshot: NetworkSnapshot }) {
  const [check, setCheck] = useState<ServiceCheck>('ping-wan')
  const [output, setOutput] = useState<{
    cell: MachineId; check: ServiceCheck; result: ReturnType<typeof serviceCheck>; at: number
  } | null>(null)
  return (
    <section className="network-tool" aria-labelledby="service-title">
      <h3 id="service-title">Kontrola serwisowa</h3>
      <p className="muted">Sprawdzenie modelu celi {cell}. Odpowiedź na ping potwierdza tylko osiągalność wybranego interfejsu.</p>
      <div className="network-form-row">
        <label>Rodzaj kontroli<select value={check} onChange={(event) => setCheck(event.currentTarget.value as ServiceCheck)}>
          {(Object.keys(serviceLabels) as ServiceCheck[]).map((id) => <option key={id} value={id}>{serviceLabels[id]}</option>)}
        </select></label>
        <button type="button" onClick={() => setOutput({ cell, check, result: serviceCheck(snapshot.state, cell, check), at: snapshot.assessedAt })}>Wykonaj kontrolę</button>
      </div>
      {output && <div className="network-service-result" role="status" data-path-state={output.result.status}>
        <strong>{output.cell} · {serviceLabels[output.check]}</strong>
        <span>{output.result.text}</span>
        <time dateTime={new Date(output.at).toISOString()}>{timeText(output.at)}</time>
      </div>}
    </section>
  )
}

function MqttExplorer({ initialBroker, snapshot }: { initialBroker: MachineId; snapshot: NetworkSnapshot }) {
  const [broker, setBroker] = useState(initialBroker)
  const [port, setPort] = useState<IoLinkPort>(1)
  const topology = cellTopology(broker)
  const sensor = topology.sensors.find((item) => item.port.number === port)
  const path = snapshot.paths[broker].mqtt
  const disconnected = snapshot.state.cells[broker].sensors.includes(port)
  const receipts = snapshot.mqtt[broker][port] ?? []
  const latest = receipts[0]
  return (
    <section className="network-tool" aria-labelledby="mqtt-title">
      <h3 id="mqtt-title">Eksplorator MQTT</h3>
      <div className="network-form-row">
        <label>Broker MQTT<select value={broker} onChange={(event) => setBroker(event.currentTarget.value as MachineId)}>
          {networkCells.map((id) => <option key={id} value={id}>{id} · {cellTopology(id).broker}</option>)}
        </select></label>
        <label>Port IO-Link<select value={port} onChange={(event) => setPort(Number(event.currentTarget.value) as IoLinkPort)}>
          {ioLinkPorts.map((id) => <option key={id} value={id}>P{id}</option>)}
        </select></label>
      </div>
      <p className="mqtt-address"><strong>{topology.brokerId} · P{port}</strong> <code>{demoMqttTopic(port)}</code></p>
      <p className="muted">Temat demonstracyjny · znormalizowane próbki dostarczone w symulacji.</p>
      <p className="network-state" data-path-state={disconnected ? 'blocked' : path.status}>
        {sensor ? (disconnected ? 'Port jest odłączony' : `Ścieżka MQTT · ${pathLabels[path.status]}`) : 'Port rezerwowy'}
      </p>
      {!latest ? <p>Brak dostarczonych próbek dla tego portu.</p> : (
        <div className="mqtt-receipt">
          <strong>Ostatnia dostawa</strong>
          <dl>
            <div><dt>Czas źródła</dt><dd>{latest.sourceTimestamp ? <time dateTime={latest.sourceTimestamp}>{timeText(latest.sourceTimestamp)}</time> : '—'}</dd></div>
            <div><dt>Czas odbioru</dt><dd><time dateTime={latest.receivedTimestamp}>{timeText(latest.receivedTimestamp)}</time></dd></div>
          </dl>
          <ul aria-label="Dostarczone próbki MQTT">
            {latest.samples.map((sample) => (
              <li key={sample.metricId}>
                <span>{metricLabels[sample.metricId as MetricId] ?? sample.metricId}</span>
                <strong>{measurementText(sample)}</strong><small>{qualityLabels[sample.quality]}</small>
              </li>
            ))}
          </ul>
          <details>
            <summary>Dostarczone próbki JSON</summary>
            <pre tabIndex={0}>{JSON.stringify(latest.samples, null, 2)}</pre>
          </details>
          <details>
            <summary>Ostatnie czasy odbioru ({receipts.length})</summary>
            <ul>{receipts.map((item) => <li key={item.receivedTimestamp}><time dateTime={item.receivedTimestamp}>{timeText(item.receivedTimestamp)}</time></li>)}</ul>
          </details>
        </div>
      )}
    </section>
  )
}

export function NetworkPanel({ initialCell, snapshot, onChange }: NetworkPanelProps) {
  const [selected, setSelected] = useState(initialCell)
  const cell = snapshot.state.cells[selected]
  function faultOption(fault: CellFault) {
    return (
      <label className="network-check" key={fault}>
        <input type="checkbox" checked={cell.faults.includes(fault)}
          onChange={(event) => onChange({ kind: 'fault', machineId: selected, fault, active: event.currentTarget.checked })} />
        {cellFaultLabels[fault]}
      </label>
    )
  }
  return (
    <section className="panel network-panel" aria-labelledby="network-title">
      <div className="panel-header">
        <h2 id="network-title">Diagnostyka sieci</h2>
        <span className="badge">Symulacja lokalna</span>
      </div>
      <NetworkTopology snapshot={snapshot} />
      <section className="network-tool" aria-labelledby="network-faults-title">
        <h3 id="network-faults-title">Awarie i naprawy</h3>
        <div className="network-form-row">
          <label>Cela serwisowa<select value={selected} onChange={(event) => setSelected(event.currentTarget.value as MachineId)}>
            {networkCells.map((id) => <option key={id} value={id}>{id}</option>)}
          </select></label>
          <button type="button" onClick={() => onChange({ kind: 'repair-cell', machineId: selected })}>Napraw celę {selected}</button>
          <button type="button" onClick={() => onChange({ kind: 'repair-all' })}>Napraw całą sieć</button>
        </div>
        <label className="network-check network-global">
          <input type="checkbox" checked={snapshot.state.coreDown} onChange={(event) => onChange({ kind: 'core', active: event.currentTarget.checked })} />
          Awaria przełącznika centralnego
        </label>
        <fieldset>
          <legend>Awarie celi {selected}</legend>
          <div className="network-options">{mainFaults.map(faultOption)}</div>
        </fieldset>
        <fieldset>
          <legend>Odłączenie czujnika IO-Link</legend>
          <div className="network-options">
            {cellTopology(selected).sensors.map(({ modelId, port, placement }) => (
              <label className="network-check" key={port.number}>
                <input type="checkbox" checked={cell.sensors.includes(port.number)} onChange={(event) =>
                  onChange({ kind: 'sensor', machineId: selected, port: port.number, active: event.currentTarget.checked })} />
                P{port.number} {modelId} · {placement}
              </label>
            ))}
          </div>
        </fieldset>
        <details className="network-more">
          <summary>Dodatkowe usterki łączy i konfiguracji</summary>
          <div className="network-options">{extraFaults.map(faultOption)}</div>
          <fieldset>
            <legend>Porty przełącznika lokalnego</legend>
            <div className="network-options">
              {localSwitchPorts.map((port) => <label className="network-check" key={port}>
                <input type="checkbox" checked={cell.disabledSwitchPorts.includes(port)} onChange={(event) =>
                  onChange({ kind: 'switch-port', machineId: selected, port, active: event.currentTarget.checked })} />
                Wyłącz port {port}
              </label>)}
            </div>
          </fieldset>
        </details>
      </section>
      <ServiceControls cell={selected} snapshot={snapshot} />
      <MqttExplorer initialBroker={initialCell} snapshot={snapshot} />
    </section>
  )
}
