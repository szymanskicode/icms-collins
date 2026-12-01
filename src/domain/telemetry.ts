export type MachineId = 'M01' | 'M02' | 'M03'
export type Quality = 'GOOD' | 'UNCERTAIN' | 'BAD' | 'STALE' | 'MISSING'
export type OperatingState = 'RUNNING' | 'STOPPED' | 'STARTING' | 'IDLE' | 'STOPPING' | 'UNKNOWN'
export type SourceType = 'CMTK' | 'PLC' | 'CNC' | 'DRIVE' | 'ENERGY_METER'

/** Normalized sample delivered to the consumer. Timestamps are ISO 8601. */
export interface Measurement {
  schemaVersion: 1
  machineId: MachineId
  componentId: string
  sourceId: string
  sourceType: SourceType
  metricId: string
  value: number | boolean | string | null
  unit: string | null
  sourceTimestamp: string | null
  receivedTimestamp: string
  quality: Quality
  simulated: boolean
}

export interface TelemetryProvider {
  connect(): Promise<void>
  disconnect(): Promise<void>
  subscribe(listener: (sample: Measurement) => void): () => void
  getLatest(machineId: MachineId): readonly Measurement[]
}

export const metricUnits = {
  vibrationVelocityRmsX: 'mm/s',
  vibrationVelocityRmsY: 'mm/s',
  vibrationVelocityRmsZ: 'mm/s',
  accelerationX: 'm/s²',
  accelerationY: 'm/s²',
  accelerationZ: 'm/s²',
  surfaceTemperature: '°C',
  coolantTemperature: '°C',
  fluidTemperature: '°C',
  oilTemperature: '°C',
  coolantFlow: 'l/min',
  flow: 'l/min',
  dischargePressure: 'bar',
  outletPressure: 'bar',
  current: 'A',
  voltage: 'V',
  power: 'kW',
  speed: 'RPM',
  load: '%',
  torque: 'Nm',
  energy: 'kWh',
  frequency: 'Hz',
  operatingHours: 'h',
  loadedHours: 'h',
  unloadedHours: 'h',
  cycles: null,
  starts: null,
  fanState: null,
  operatingState: null,
  alarms: null,
} as const

/** Project aliases for planned channels. Vendor process fields and NodeIds are pending. */
export type MetricId = keyof typeof metricUnits

/** Continuity tolerance for the demo's one-second sample cadence. */
export const maxContinuousSampleGapMs = 1500

/** Provisional demo input ranges, pending hardware confirmation. */
export const demoInputRanges: Partial<Record<MetricId, readonly [number, number]>> = {
  surfaceTemperature: [0, 70],
  dischargePressure: [0, 10],
  outletPressure: [0, 20],
}
