import { deviceModels } from '../../domain/deviceModels'
import { cellTopology, ioLinkPorts, networkCells, networkDevices } from '../../domain/network'
import type { MachineId } from '../../domain/telemetry'
import { DeviceHotspot } from '../info/DeviceInformation'

export function CellWiring({ machineId }: { machineId: MachineId }) {
  const cell = cellTopology(machineId)
  const server = deviceModels['diagnostic-server']
  const corePort = networkCells.indexOf(machineId) + 1
  const controller = machineId === 'M01' ? 'Sterownik CNC' : `PLC ${cell.controller} (ref.)`
  const network = [
    { id: `${machineId}:switch`, label: cell.localSwitch, connection: 'Wyjście · port 4' },
    { id: `${machineId}:nat`, label: cell.router, connection: 'LAN → WAN' },
    { id: 'OT:core-switch', label: networkDevices.get('OT:core-switch')?.modelId, connection: `Wejście · port ${corePort}, wyjście · port 4` },
    { id: 'OT:server', label: `${server.manufacturer} ${server.model}`, connection: 'Serwer diagnostyczny' },
  ] as const

  return (
    <section className="cell-wiring" aria-labelledby="cell-wiring-title">
      <header className="cell-wiring-heading">
        <h3 id="cell-wiring-title">Schemat połączeń</h3>
        <span>Widok poglądowy · {machineId}</span>
      </header>
      <div className="wiring-group">
        <h4>Czujniki → porty {cell.broker}</h4>
        <ul className="wiring-connections" aria-label="Przypisanie czujników do portów IO-Link">
          {ioLinkPorts.map((port) => {
            const sensor = cell.sensors.find((source) => source.port.number === port)
            return (
              <li key={port} className="wiring-connection">
                {sensor ? <>
                  <div className="wiring-device">
                    <DeviceHotspot identity={{ instanceId: sensor.id }} label={`${sensor.modelId} przy porcie P${port} · ${sensor.placement}`}>
                      {sensor.modelId}
                    </DeviceHotspot>
                    <span>{sensor.placement}</span>
                  </div>
                  <span className="wiring-edge">IO-Link</span>
                </> : <span className="wiring-reserve">Wolny port · rezerwa</span>}
                <strong>P{port}</strong>
              </li>
            )
          })}
        </ul>
      </div>
      <div className="wiring-group">
        <h4>Dane pomiarowe przez Ethernet</h4>
        <ul className="wiring-connections" aria-label="Wejścia lokalnego przełącznika">
          <li className="wiring-connection">
            <div className="wiring-device">
              <DeviceHotspot identity={{ instanceId: cell.brokerId }} label={`Balluff ${cell.broker} ${machineId}`}>Balluff {cell.broker}</DeviceHotspot>
              <span>LAN2</span>
            </div>
            <span className="wiring-edge">MQTT</span>
            <span>{cell.localSwitch} · port 1</span>
          </li>
          <li className="wiring-connection">
            <div className="wiring-device">
              <DeviceHotspot identity={{ instanceId: cell.controllerId }} label={`Sterownik ${machineId}`}>{controller}</DeviceHotspot>
            </div>
            <span className="wiring-edge" data-protocol="opc">OPC UA</span>
            <span>{cell.localSwitch} · port 2</span>
          </li>
        </ul>
        <ol className="wiring-uplink" aria-label="Wspólna trasa do serwera">
          {network.map(({ id, label, connection }) => (
            <li key={id}>
              <DeviceHotspot identity={{ instanceId: id }} label={`${label} na schemacie połączeń`}>{label}</DeviceHotspot>
              <span>{connection}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
