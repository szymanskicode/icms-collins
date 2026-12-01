import type { DeviceModelId } from './deviceModels'
import { machineConfigurations } from './machines'
import type { MachineId, MetricId } from './telemetry'

export type DeviceInstanceId = `${MachineId | 'OT'}:${string}`
export type IoLinkPort = 1 | 2 | 3 | 4
type SensorModelId = Extract<DeviceModelId, 'BCM0001' | 'BSP00PN' | 'BSP00PP' | 'SM6000' | 'SM9000' | 'TA2447'>

interface InstanceBase {
  id: DeviceInstanceId
  machineId: MachineId | null
  modelId: DeviceModelId
  placement: string
  connectedComponentIds: readonly DeviceInstanceId[]
  installation: 'reference' | 'existing' | 'optional' | 'reserve' | 'service'
}

interface PassiveInstance extends InstanceBase {
  sourceId: null
  port: null
}

interface SourceInstance extends InstanceBase {
  machineId: MachineId
  sourceId: DeviceInstanceId
  componentId: DeviceInstanceId
  metrics: readonly MetricId[]
}

export interface SensorInstance extends SourceInstance {
  modelId: SensorModelId
  sourceType: 'CMTK'
  port: { kind: 'io-link'; number: IoLinkPort; masterId: DeviceInstanceId }
}

interface ControllerSource extends SourceInstance {
  sourceType: 'CNC' | 'PLC' | 'DRIVE'
  port: null
}

export type TelemetryInstance = SensorInstance | ControllerSource
export type DeviceInstance = PassiveInstance | TelemetryInstance

function place(
  scope: MachineId | 'OT', key: string, modelId: DeviceModelId, placement: string,
  connectedComponentIds: readonly DeviceInstanceId[] = [],
  installation: InstanceBase['installation'] = 'reference',
): PassiveInstance {
  return {
    id: `${scope}:${key}`, machineId: scope === 'OT' ? null : scope, modelId, placement,
    connectedComponentIds, installation, sourceId: null, port: null,
  }
}

const vibrationAndTemperature = [
  'vibrationVelocityRmsX', 'vibrationVelocityRmsY', 'vibrationVelocityRmsZ', 'surfaceTemperature',
] as const

function sensor(
  machineId: MachineId, port: IoLinkPort, modelId: SensorModelId, placement: string,
  componentId: DeviceInstanceId, metrics: readonly MetricId[],
): SensorInstance {
  const id = `${machineId}:sensor-p${port}` as const
  const masterId = `${machineId}:cmtk` as const
  return {
    id, machineId, modelId, placement, connectedComponentIds: [componentId, masterId],
    installation: 'reference', sourceId: id, sourceType: 'CMTK', componentId, metrics,
    port: { kind: 'io-link', number: port, masterId },
  }
}

export const ioLinkSensors: readonly SensorInstance[] = [
  sensor('M01', 1, 'BCM0001', 'Przód wrzeciona', 'M01:front-spindle', vibrationAndTemperature),
  sensor('M01', 2, 'BCM0001', 'Tył wrzeciona', 'M01:rear-spindle', vibrationAndTemperature),
  sensor('M01', 3, 'SM6000', 'Obieg chłodziwa narzędzia', 'M01:coolant-circuit', ['coolantFlow', 'coolantTemperature']),
  sensor('M02', 1, 'BCM0001', 'Silnik pompy', 'M02:motor', vibrationAndTemperature),
  sensor('M02', 2, 'BCM0001', 'Korpus pompy', 'M02:pump-stage', vibrationAndTemperature),
  sensor('M02', 3, 'BSP00PN', 'Tłoczenie pompy', 'M02:discharge', ['dischargePressure']),
  sensor('M02', 4, 'SM9000', 'Obieg pompy', 'M02:fluid-circuit', ['flow', 'fluidTemperature']),
  sensor('M03', 1, 'BCM0001', 'Silnik sprężarki', 'M03:motor', vibrationAndTemperature),
  sensor('M03', 2, 'BCM0001', 'Moduł śrubowy', 'M03:screw-module', vibrationAndTemperature),
  sensor('M03', 3, 'BSP00PP', 'Wylot sprężonego powietrza', 'M03:air-outlet', ['outletPressure']),
  sensor('M03', 4, 'TA2447', 'Obieg oleju', 'M03:oil-circuit', ['oilTemperature']),
]

const machineComponents = [
  place('M01', 'machine', 'cnc', 'Maszyna M01'),
  place('M01', 'front-spindle', 'spindle', 'Przód wrzeciona', ['M01:machine']),
  place('M01', 'rear-spindle', 'spindle', 'Tył wrzeciona', ['M01:machine']),
  place('M01', 'coolant-circuit', 'coolant-circuit', 'Obieg chłodziwa narzędzia', ['M01:machine']),
  place('M01', 'coolant-pump', 'coolant-pump', 'Obieg chłodziwa narzędzia', ['M01:coolant-circuit']),
  place('M02', 'machine', 'centrifugal-pump', 'Maszyna M02'),
  place('M02', 'motor', 'motor', 'Strona silnika', ['M02:machine']),
  place('M02', 'pump-stage', 'pump-stage', 'Strona pompy', ['M02:machine']),
  place('M02', 'discharge', 'pump-discharge', 'Strona tłoczna', ['M02:pump-stage']),
  place('M02', 'fluid-circuit', 'pump-fluid-circuit', 'Obieg pompy', ['M02:pump-stage']),
  place('M03', 'machine', 'screw-compressor', 'Maszyna M03'),
  place('M03', 'motor', 'motor', 'Strona silnika', ['M03:machine']),
  place('M03', 'screw-module', 'screw-module', 'Zespół sprężający', ['M03:machine']),
  place('M03', 'air-outlet', 'air-outlet', 'Wylot sprężarki', ['M03:screw-module']),
  place('M03', 'oil-circuit', 'oil-circuit', 'Obieg oleju', ['M03:screw-module']),
  place('M03', 'cooler', 'cooler', 'Układ chłodzenia', ['M03:machine']),
  place('M03', 'fan', 'fan', 'Chłodnica sprężarki', ['M03:cooler']),
]

function cellInfrastructure(machineId: MachineId): readonly DeviceInstance[] {
  const masterId = `${machineId}:cmtk` as const
  const switchId = `${machineId}:switch` as const
  const natId = `${machineId}:nat` as const
  const controllerId = `${machineId}:controller` as const
  const machine = `${machineId}:machine` as const
  const isCnc = machineId === 'M01'
  const controller: ControllerSource = {
    id: controllerId, machineId, modelId: isCnc ? 'CNC-existing' : 'S7-1200 1214C',
    placement: 'Istniejąca szafa sterowania', connectedComponentIds: [machine, switchId],
    installation: 'existing', sourceId: controllerId, sourceType: isCnc ? 'CNC' : 'PLC',
    componentId: machine, metrics: machineConfigurations[machineId].controllerMetrics, port: null,
  }

  return [
    place(machineId, 'cmtk', 'BAV002N', 'Cela maszyny', [switchId]),
    place(machineId, 'cmtk-supply', 'BAE0111', 'Zasilanie CMTK', [masterId]),
    place(machineId, 'network-supply', 'HDR-60-24', 'Zasilanie sieci celi', [switchId, natId]),
    place(machineId, 'switch', 'EDS-405A', 'Cela maszyny', [natId]),
    place(machineId, 'nat', 'NAT-102', 'Granica celi i sieci OT', ['OT:core-switch']),
    controller,
    place(machineId, 'eth-cmtk', 'Ethernet Cat5e/6', 'LAN2 BAV – port 1 przełącznika', [masterId, switchId]),
    place(machineId, 'eth-controller', 'Ethernet Cat5e/6', 'Sterownik – port 2 przełącznika', [controllerId, switchId]),
    place(machineId, 'eth-nat-lan', 'Ethernet Cat5e/6', 'Port 4 przełącznika – NAT LAN', [switchId, natId]),
    place(machineId, 'eth-nat-wan', 'Ethernet Cat5e/6', 'NAT WAN – przełącznik centralny', [natId, 'OT:core-switch']),
  ]
}

const optionalDrives: readonly ControllerSource[] = (['M02', 'M03'] as const).map((machineId) => {
  const id = `${machineId}:drive` as const
  const componentId = `${machineId}:motor` as const
  return {
    id, machineId, modelId: 'G120 CU240E-2 PN',
    placement: 'Istniejący napęd w celi. Bezpośredni odczyt opcjonalny.',
    connectedComponentIds: [componentId], installation: 'optional',
    sourceId: id, sourceType: 'DRIVE', componentId, metrics: [], port: null,
  }
})

export const deviceInstances: readonly DeviceInstance[] = [
  ...machineComponents,
  ...ioLinkSensors,
  ...ioLinkSensors.map(({ id, machineId, port, placement }) =>
    place(machineId, `io-link-cable-p${port.number}`, 'BCC03RM', placement, [port.masterId, id])),
  ...cellInfrastructure('M01'),
  ...cellInfrastructure('M02'),
  ...cellInfrastructure('M03'),
  ...optionalDrives,
  place('OT', 'core-switch', 'EDS-408A', 'Centralna sieć OT'),
  place('OT', 'core-supply', 'HDR-60-24', 'Zasilanie przełącznika centralnego', ['OT:core-switch']),
  place('OT', 'server', 'diagnostic-server', 'Centralna sieć OT', ['OT:core-switch']),
  place('OT', 'laptop', 'service-laptop', 'Stanowisko serwisowe', [], 'service'),
  place('OT', 'eth-server', 'Ethernet Cat5e/6', 'Serwer – port 4 przełącznika centralnego', ['OT:server', 'OT:core-switch']),
  place('OT', 'eth-reserve', 'Ethernet Cat5e/6', 'Pozycja BOM bez przypisanej trasy', [], 'reserve'),
  place('OT', 'eth-service', 'Ethernet Cat5e/6', 'Przewód stanowiska serwisowego', ['OT:laptop'], 'service'),
]

/** IO-Link source IDs identify individual sensors. The master ID identifies the cell broker. */
export const telemetrySources: readonly TelemetryInstance[] = deviceInstances.filter(
  (instance): instance is TelemetryInstance => instance.sourceId !== null,
)
