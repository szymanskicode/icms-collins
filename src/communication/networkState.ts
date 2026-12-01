import { cellLan, cellTopology, endpointPorts, serviceLan, otLan, type LocalSwitchPort, type NetworkProtocol } from '../domain/network'
import type { IoLinkPort } from '../domain/deviceInstances'
import type { MachineId } from '../domain/telemetry'

export const cellFaultLabels = {
  bavPower: 'Brak zasilania BAV',
  lan2Cable: 'Odłączony przewód LAN2 BAV',
  wrongAddress: 'Błędny adres LAN2 BAV',
  wrongMask: 'Błędna maska LAN2 BAV',
  wrongGateway: 'Błędna brama LAN2 BAV',
  ipConflict: 'Okresowy konflikt IP BAV',
  localSwitch: 'Awaria przełącznika lokalnego',
  nat: 'Awaria NAT',
  wanUplink: 'Przerwa łącza WAN',
  mqttPat: 'Błędna reguła PAT dla MQTT',
  opcPat: 'Błędna reguła PAT dla OPC UA',
  mqttTcp: 'Blokada TCP dla MQTT',
  opcTcp: 'Blokada TCP dla OPC UA',
  mqttSession: 'Utrata sesji MQTT (TLS / dostęp)',
  opcUnavailable: 'Niedostępna usługa OPC UA',
  degradedLink: 'Opóźnienie i utrata próbek',
} as const

export type CellFault = keyof typeof cellFaultLabels
export interface CellNetworkState {
  readonly faults: readonly CellFault[]
  readonly sensors: readonly IoLinkPort[]
  readonly disabledSwitchPorts: readonly LocalSwitchPort[]
}

export interface NetworkState {
  readonly enabled: boolean
  readonly coreDown: boolean
  readonly cells: Readonly<Record<MachineId, CellNetworkState>>
}

export type NetworkChange =
  | { kind: 'core'; active: boolean }
  | { kind: 'fault'; machineId: MachineId; fault: CellFault; active: boolean }
  | { kind: 'sensor'; machineId: MachineId; port: IoLinkPort; active: boolean }
  | { kind: 'switch-port'; machineId: MachineId; port: LocalSwitchPort; active: boolean }
  | { kind: 'repair-cell'; machineId: MachineId }
  | { kind: 'repair-all' }

const emptyCell = (): CellNetworkState => ({ faults: [], sensors: [], disabledSwitchPorts: [] })

export function healthyNetwork(enabled = false): NetworkState {
  return { enabled, coreDown: false, cells: { M01: emptyCell(), M02: emptyCell(), M03: emptyCell() } }
}

function setMember<T>(items: readonly T[], item: T, active: boolean) {
  return active ? [...new Set([...items, item])] : items.filter((value) => value !== item)
}

export function changeNetwork(state: NetworkState, change: NetworkChange): NetworkState {
  if (!state.enabled) return state
  if (change.kind === 'core') return { ...state, coreDown: change.active }
  if (change.kind === 'repair-all') return healthyNetwork(true)
  const cell = state.cells[change.machineId]
  let updated: CellNetworkState
  switch (change.kind) {
    case 'repair-cell': updated = emptyCell(); break
    case 'fault': updated = { ...cell, faults: setMember(cell.faults, change.fault, change.active) }; break
    case 'switch-port': updated = { ...cell, disabledSwitchPorts: setMember(cell.disabledSwitchPorts, change.port, change.active) }; break
    case 'sensor': {
      if (!cellTopology(change.machineId).sensors.some(({ port }) => port.number === change.port)) return state
      updated = { ...cell, sensors: setMember(cell.sensors, change.port, change.active) }
      break
    }
  }
  return { ...state, cells: { ...state.cells, [change.machineId]: updated } }
}

function pathStages(state: NetworkState, machineId: MachineId, protocol: NetworkProtocol) {
  const cell = state.cells[machineId]
  const mqtt = protocol === 'MQTT'
  const labels = (flags: readonly CellFault[]) => flags.filter((flag) => cell.faults.includes(flag)).map((flag) => cellFaultLabels[flag])
  const wan = [...labels(['nat', 'wanUplink']), ...(state.coreDown ? ['Awaria przełącznika centralnego'] : [])]
  const tcp = [
    ...wan, ...labels(['localSwitch', ...(mqtt
      ? ['bavPower', 'lan2Cable', 'wrongAddress', 'wrongMask', 'wrongGateway', 'mqttPat', 'mqttTcp'] as const
      : ['opcPat', 'opcTcp'] as const)]),
    ...([mqtt ? 1 : 2, 4] as const).filter((port) => cell.disabledSwitchPorts.includes(port)).map((port) => `Wyłączony port ${port} przełącznika`),
  ]
  const application = [...tcp, ...labels([mqtt ? 'mqttSession' : 'opcUnavailable'])]
  const impaired = labels(mqtt ? ['ipConflict', 'degradedLink'] : ['degradedLink'])
  return { wan, tcp, application, impaired }
}

export function networkPath(state: NetworkState, machineId: MachineId, protocol: NetworkProtocol) {
  const { application, impaired } = pathStages(state, machineId, protocol)
  const status = application.length ? 'blocked' : impaired.length ? 'impaired' : 'ready'
  return { status, reasons: application.length ? application : impaired } as const
}

export interface CellPaths {
  readonly mqtt: ReturnType<typeof networkPath>
  readonly opc: ReturnType<typeof networkPath>
}

export function networkPaths(state: NetworkState): Readonly<Record<MachineId, CellPaths>> {
  return {
    M01: paths('M01'), M02: paths('M02'), M03: paths('M03'),
  }
  function paths(id: MachineId): CellPaths {
    return { mqtt: networkPath(state, id, 'MQTT'), opc: networkPath(state, id, 'OPC UA') }
  }
}

export type ServiceCheck = 'ipconfig' | 'ping-wan' | 'ping-lan1' | 'tcp-mqtt' | 'tcp-opc' | 'mqtt' | 'opc'
export const serviceLabels: Record<ServiceCheck, string> = {
  ipconfig: 'ipconfig /all · interfejs serwera OT',
  'ping-wan': 'ping · interfejs WAN NAT z serwera OT',
  'ping-lan1': 'ping · BAV LAN1 z laptopa serwisowego',
  'tcp-mqtt': 'Test-NetConnection · port MQTT',
  'tcp-opc': 'Test-NetConnection · port OPC UA',
  mqtt: 'Test usługi MQTT',
  opc: 'Test usługi OPC UA',
}

export function serviceCheck(state: NetworkState, machineId: MachineId, check: ServiceCheck) {
  const cell = cellTopology(machineId)
  if (check === 'ipconfig') {
    return { status: 'info', text: `Serwer ${otLan.server} · podsieć ${otLan.subnet} · adres WAN celi ${cell.wan} · sieć lokalna ${cellLan.subnet}` } as const
  }
  if (check === 'ping-lan1') {
    const down = state.cells[machineId].faults.includes('bavPower')
    return {
      status: down ? 'blocked' : 'ready',
      text: down ? 'Brak odpowiedzi LAN1 · brak zasilania BAV.' : `Odpowiedź LAN1 ${serviceLan.bav} · bezpośrednio w podsieci ${serviceLan.subnet}.`,
    } as const
  }
  const protocol = check === 'tcp-opc' || check === 'opc' ? 'OPC UA' : 'MQTT'
  const stages = pathStages(state, machineId, protocol)
  const reasons = check === 'ping-wan' ? stages.wan : check.startsWith('tcp-') ? stages.tcp : stages.application
  const endpoint = check === 'ping-wan' ? cell.wan : `${cell.wan}:${endpointPorts[protocol]}`
  const degraded = check !== 'ping-wan' && stages.impaired.length > 0
  return {
    status: reasons.length ? 'blocked' : degraded ? 'impaired' : 'ready',
    text: reasons.length ? `${endpoint} · ${reasons.join(' · ')}`
      : degraded ? `${endpoint} · połączenie niestabilne · ${stages.impaired.join(' · ')}`
        : `${endpoint} · odpowiedź w modelu lokalnym.`,
  } as const
}

