import { deviceInstances, ioLinkSensors, telemetrySources, type DeviceInstanceId, type IoLinkPort } from './deviceInstances'
import type { MachineId } from './telemetry'

export const networkCells = ['M01', 'M02', 'M03'] as const
export const ioLinkPorts = [1, 2, 3, 4] as const satisfies readonly IoLinkPort[]
export const localSwitchPorts = [1, 2, 4] as const
export type LocalSwitchPort = typeof localSwitchPorts[number]
export type NetworkProtocol = 'MQTT' | 'OPC UA'

export const cellLan = {
  subnet: '192.168.1.0/24', gateway: '192.168.1.1', switch: '192.168.1.2',
  controller: '192.168.1.10', drive: '192.168.1.11', bav: '192.168.1.20', laptop: '192.168.1.200',
} as const
export const serviceLan = { subnet: '192.168.10.0/24', bav: '192.168.10.1', addressType: 'DHCP' } as const
export const otLan = { subnet: '10.10.10.0/24', core: '10.10.10.2', server: '10.10.10.100', laptop: '10.10.10.200' } as const

const wanAddresses = { M01: '10.10.10.11', M02: '10.10.10.12', M03: '10.10.10.13' } as const
export const endpointPorts = { MQTT: 8883, 'OPC UA': 4840 } as const

export const networkDevices = new Map<string, (typeof deviceInstances)[number]>(deviceInstances.map((device) => [device.id, device]))
export const networkSources = new Map<string, (typeof telemetrySources)[number]>(telemetrySources.map((source) => [source.sourceId, source]))

export function cellTopology(machineId: MachineId) {
  const brokerId: DeviceInstanceId = `${machineId}:cmtk`
  const controllerId: DeviceInstanceId = `${machineId}:controller`
  return {
    machineId, wan: wanAddresses[machineId], brokerId, controllerId,
    broker: networkDevices.get(brokerId)?.modelId,
    controller: networkDevices.get(controllerId)?.modelId,
    localSwitch: networkDevices.get(`${machineId}:switch`)?.modelId,
    router: networkDevices.get(`${machineId}:nat`)?.modelId,
    sensors: ioLinkSensors.filter((sensor) => sensor.machineId === machineId),
  }
}

export function demoMqttTopic(port: IoLinkPort) {
  return `cmtk/cmtkv1/port${port}/pd`
}
