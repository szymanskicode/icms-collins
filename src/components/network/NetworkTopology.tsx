import { cellLan, cellTopology, endpointPorts, networkCells, networkDevices, otLan, serviceLan } from '../../domain/network'
import { machineNames } from '../../domain/machines'
import { deviceModels } from '../../domain/deviceModels'
import type { NetworkSnapshot } from '../../store/useSimulation'
import { DeviceHotspot } from '../info/DeviceInformation'

const pathLabels = { blocked: 'Niedostępna', impaired: 'Niestabilna' }
const server = deviceModels['diagnostic-server']
const serverName = [server.manufacturer, server.model].filter(Boolean).join(' ')

export function NetworkTopology({ snapshot }: { snapshot: NetworkSnapshot }) {
  return (
    <section className="network-topology" aria-labelledby="topology-title">
      <h3 id="topology-title">Topologia trzech cel</h3>
      <div className="network-core" data-path-state={snapshot.state.coreDown ? 'blocked' : 'ready'}>
        <div data-info-context><strong>Sieć OT</strong> <span>{otLan.subnet}</span></div>
        <div>
          <DeviceHotspot identity={{ instanceId: 'OT:core-switch' }} label="Przełącznik centralny EDS-408A">{networkDevices.get('OT:core-switch')?.modelId}</DeviceHotspot>
          <span data-info-context> · {otLan.core} · port 4 → </span>
          <DeviceHotspot identity={{ instanceId: 'OT:server' }} label={`Serwer diagnostyczny ${serverName}`}>{serverName}</DeviceHotspot>
          <span data-info-context> · {otLan.server}</span>
        </div>
        <p>Porty 1–3 → WAN urządzeń NAT cel M01–M03, w tej kolejności</p>
        <p>Port 5 → <DeviceHotspot identity={{ instanceId: 'OT:laptop' }} label="Laptop serwisowy w sieci OT">Laptop serwisowy</DeviceHotspot> · porty 6–8: rezerwa</p>
        <p><DeviceHotspot identity={{ instanceId: 'OT:core-supply' }} label="Zasilacz przełącznika centralnego HDR-60-24">HDR-60-24</DeviceHotspot> → zasilanie EDS-408A</p>
        {snapshot.state.coreDown && <span className="network-state">Awaria przełącznika centralnego</span>}
      </div>
      <div className="network-cell-grid">
        {networkCells.map((id, index) => {
          const cell = cellTopology(id)
          const cellState = snapshot.state.cells[id]
          const { mqtt, opc } = snapshot.paths[id]
          const routes = [['MQTT', mqtt, cell.broker, cellLan.bav, 1], ['OPC UA', opc, cell.controller, cellLan.controller, 2]] as const
          return (
            <article className="network-cell" aria-label={`Topologia ${id}`} key={id}>
              <h4>
                <DeviceHotspot identity={{ instanceId: `${id}:machine` }} label={`${id} ${machineNames[id]}`} className="machine-id">{id}</DeviceHotspot>
                {machineNames[id]}
              </h4>
              <div className="network-cell-lan">
                <span data-info-context>Izolowana sieć LAN · {cellLan.subnet}</span>
                <span><DeviceHotspot identity={{ instanceId: `${id}:switch` }} label={`Przełącznik ${cell.localSwitch} ${id}`}>Przełącznik {cell.localSwitch}</DeviceHotspot>
                  <span data-info-context> · {cellLan.switch}</span></span>
                <span><DeviceHotspot identity={{ instanceId: `${id}:nat` }} label={`${cell.router} ${id}`}>{cell.router}</DeviceHotspot>
                  <span data-info-context> · LAN {cellLan.gateway} · WAN {cell.wan} → port {index + 1} EDS-408A</span></span>
              </div>
              {routes.map(([protocol, path, model, address, switchPort]) => (
                <div className="network-route" key={protocol} data-protocol={protocol} data-path-state={path.status}>
                  <div className="network-route-heading">
                    <DeviceHotspot identity={{ modelId: protocol }} label={`${protocol} ${id}`}>{protocol}</DeviceHotspot>
                    {path.status !== 'ready' && <span className="network-state">{pathLabels[path.status]}</span>}
                  </div>
                  <p><DeviceHotspot identity={{ instanceId: protocol === 'MQTT' ? cell.brokerId : cell.controllerId }}
                    label={protocol === 'MQTT' ? `${model} ${id} w topologii` : `Sterownik ${id} w topologii`}>
                    {protocol === 'MQTT' ? `${model} · LAN2` : id === 'M01' ? 'Sterownik CNC' : `Sterownik PLC · ${model} (ref.)`}
                  </DeviceHotspot></p>
                  <p data-info-context>{address} → port {switchPort} {cell.localSwitch} → port 4 → LAN {cell.router} → WAN → EDS-408A → serwer</p>
                  <p className="network-endpoint" data-info-context>PAT {cell.wan}:{endpointPorts[protocol]} → {address}:{endpointPorts[protocol]}</p>
                  {path.reasons.length > 0 && <p className="network-reason">{path.reasons.join(' · ')}</p>}
                  {protocol === 'MQTT' && (
                    <div className="network-sensors">
                    <DeviceHotspot identity={{ modelId: 'IO-Link' }} label={`IO-Link w celi ${id}`}>IO-Link · czujniki BAV002N</DeviceHotspot>
                    <ul className="network-port-list" aria-label={`Porty IO-Link ${id}`}>
                      {cell.sensors.map(({ modelId, placement, port, id: sensorId }) => (
                        <li key={port.number} data-disconnected={cellState.sensors.includes(port.number)}>
                          <DeviceHotspot identity={{ instanceId: sensorId }} label={`${id} P${port.number} ${modelId}`}>P{port.number} {modelId}</DeviceHotspot>
                          <span data-info-context> · {placement}</span>
                          {cellState.sensors.includes(port.number) && <span> · odłączony</span>}
                        </li>
                      ))}
                      {id === 'M01' && <li data-info-context><strong>P4</strong> · rezerwa</li>}
                    </ul>
                    </div>
                  )}
                </div>
              ))}
              <section className="network-detail" aria-label={`Serwis i zasilanie ${id}`}>
                <h5>Pozostałe porty EDS-405A</h5>
                <p>Port 3 → {id === 'M01' ? 'opcjonalny napęd, zależnie od wyposażenia' :
                  <DeviceHotspot identity={{ instanceId: `${id}:drive` }} label={`Opcjonalny napęd ${id}`}>SINAMICS G120 (opcjonalnie)</DeviceHotspot>}</p>
                <p>Port 5 → serwis lub rezerwa</p>
                <h5>Bezpośredni serwis BAV</h5>
                <p>BAV LAN1 · {serviceLan.bav}/24 · {serviceLan.addressType} ↔ <DeviceHotspot identity={{ instanceId: 'OT:laptop' }} label={`Laptop serwisowy przy BAV ${id}`}>Laptop serwisowy</DeviceHotspot></p>
                <h5>Zasilanie</h5>
                <p><DeviceHotspot identity={{ instanceId: `${id}:cmtk-supply` }} label={`Zasilacz BAE0111 ${id}`}>BAE0111</DeviceHotspot> → BAV002N i czujniki</p>
                <p><DeviceHotspot identity={{ instanceId: `${id}:network-supply` }} label={`Zasilacz HDR-60-24 ${id}`}>HDR-60-24</DeviceHotspot> → EDS-405A i NAT-102</p>
              </section>
            </article>
          )
        })}
      </div>
      <section className="network-core" aria-labelledby="data-flow-title">
        <h4 id="data-flow-title">Przepływ danych na serwerze i do panelu technika</h4>
        <p>MQTT z trzech brokerów i OPC UA ze sterowników → <DeviceHotspot identity={{ modelId: 'Node-RED' }} label="Node-RED na serwerze">Node-RED</DeviceHotspot> → normalizacja i ocena jakości → diagnostyka maszyn</p>
        <p>Historia pomiarów → <DeviceHotspot identity={{ modelId: 'InfluxDB' }} label="InfluxDB dla historii pomiarów">InfluxDB OSS 2.x</DeviceHotspot></p>
        <p>Panel technika ← <DeviceHotspot identity={{ modelId: 'REST' }} label="API REST panelu technika">API REST</DeviceHotspot> i <DeviceHotspot identity={{ modelId: 'WebSocket' }} label="WebSocket panelu technika">WebSocket</DeviceHotspot></p>
      </section>
      <p className="muted">PAT, dostęp OPC UA i TLS pokazano jako wariant referencyjny wymagający potwierdzenia sprzętowego.</p>
    </section>
  )
}
