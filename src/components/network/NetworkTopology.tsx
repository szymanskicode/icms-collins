import { cellLan, cellTopology, endpointPorts, networkCells, networkDevices, otLan, serviceLan } from '../../domain/network'
import { machineNames } from '../../domain/machines'
import type { NetworkSnapshot } from '../../store/useSimulation'
import { DeviceHotspot } from '../info/DeviceInformation'

export const pathLabels = { ready: 'Dostępna', blocked: 'Niedostępna', impaired: 'Niestabilna' }

export function NetworkTopology({ snapshot }: { snapshot: NetworkSnapshot }) {
  return (
    <section className="network-topology" aria-labelledby="topology-title">
      <h3 id="topology-title">Topologia trzech cel</h3>
      <div className="network-core" data-path-state={snapshot.state.coreDown ? 'blocked' : 'ready'}>
        <div data-info-context><strong>Sieć OT</strong> <span>{otLan.subnet}</span></div>
        <div>
          <DeviceHotspot identity={{ instanceId: 'OT:core-switch' }} label="Przełącznik centralny EDS-408A">{networkDevices.get('OT:core-switch')?.modelId}</DeviceHotspot>
          <span data-info-context> · {otLan.core} → </span>
          <DeviceHotspot identity={{ instanceId: 'OT:server' }} label="Serwer diagnostyczny w topologii">Serwer</DeviceHotspot>
          <span data-info-context> · {otLan.server}</span>
        </div>
        <span className="network-state">{snapshot.state.coreDown ? 'Awaria przełącznika centralnego' : 'Przełącznik centralny dostępny'}</span>
      </div>
      <div className="network-cell-grid">
        {networkCells.map((id) => {
          const cell = cellTopology(id)
          const cellState = snapshot.state.cells[id]
          const { mqtt, opc } = snapshot.paths[id]
          const routes = [['MQTT', mqtt, cell.broker, cellLan.bav, 1], ['OPC UA', opc, cell.controller, cellLan.controller, 2]] as const
          return (
            <article className="network-cell" aria-label={`Topologia ${id}`} key={id}>
              <h4><span className="machine-id">{id}</span> {machineNames[id]}</h4>
              <div className="network-cell-lan">
                <span data-info-context>Izolowana sieć LAN · {cellLan.subnet}</span>
                <span><DeviceHotspot identity={{ instanceId: `${id}:switch` }} label={`Przełącznik ${cell.localSwitch} ${id}`}>Przełącznik {cell.localSwitch}</DeviceHotspot>
                  <span data-info-context> · {cellLan.switch}</span></span>
                <span><DeviceHotspot identity={{ instanceId: `${id}:nat` }} label={`${cell.router} ${id}`}>{cell.router}</DeviceHotspot>
                  <span data-info-context> · LAN {cellLan.gateway} · WAN {cell.wan}</span></span>
              </div>
              {routes.map(([protocol, path, model, address, switchPort]) => (
                <div className="network-route" key={protocol} data-protocol={protocol} data-path-state={path.status}>
                  <div className="network-route-heading">
                    <DeviceHotspot identity={{ modelId: protocol }} label={`${protocol} ${id}`}><strong>{protocol}</strong></DeviceHotspot>
                    <span className="network-state">{pathLabels[path.status]}</span>
                  </div>
                  <p><DeviceHotspot identity={{ instanceId: protocol === 'MQTT' ? cell.brokerId : cell.controllerId }}
                    label={protocol === 'MQTT' ? `${model} ${id} w topologii` : `Sterownik ${id} w topologii`}>
                    {protocol === 'MQTT' ? `${model} · LAN2` : id === 'M01' ? 'Sterownik CNC' : `Sterownik PLC · ${model} (ref.)`}
                  </DeviceHotspot></p>
                  <p data-info-context>{address} → port {switchPort} {cell.localSwitch} → {cell.router} → OT</p>
                  <p className="network-endpoint" data-info-context>PAT {cell.wan}:{endpointPorts[protocol]} → {address}:{endpointPorts[protocol]}</p>
                  {path.reasons.length > 0 && <p className="network-reason">{path.reasons.join(' · ')}</p>}
                  {protocol === 'MQTT' && (
                    <ul className="network-port-list" aria-label={`Porty IO-Link ${id}`}>
                      {cell.sensors.map(({ modelId, placement, port, id: sensorId }) => (
                        <li key={port.number} data-disconnected={cellState.sensors.includes(port.number)}>
                          <DeviceHotspot identity={{ instanceId: sensorId }} label={`${id} P${port.number} ${modelId}`}><strong>P{port.number} {modelId}</strong></DeviceHotspot>
                          <span data-info-context> · {placement}</span>
                          {cellState.sensors.includes(port.number) && <span> · odłączony</span>}
                        </li>
                      ))}
                      {id === 'M01' && <li data-info-context><strong>P4</strong> · rezerwa</li>}
                    </ul>
                  )}
                </div>
              ))}
              <p className="muted" data-info-context>BAV LAN1 · {serviceLan.bav} · {serviceLan.addressType} · serwis bezpośredni</p>
            </article>
          )
        })}
      </div>
      <p className="muted">PAT, dostęp OPC UA i TLS pokazano jako wariant referencyjny wymagający potwierdzenia sprzętowego.</p>
    </section>
  )
}
