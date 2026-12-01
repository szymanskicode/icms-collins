import { telemetrySources } from '../../domain/deviceInstances'
import type { MachineId, MetricId } from '../../domain/telemetry'
import type { DiagnosticSnapshot } from '../../store/useSimulation'
export { measurementText, metricLabels, numberText, operatingLabels, qualityLabels, severityLabels, timeText } from '../telemetryLabels'

export type Channel = DiagnosticSnapshot['data']['channels'][number]
export type Reading = NonNullable<Channel['current']>
export type Signal = DiagnosticSnapshot['bands'][number]['configured']['signal']

interface Priority {
  label: string
  source: string
  metric: MetricId | 'rms'
  signal?: Signal
}

export const priorities: Record<MachineId, readonly Priority[]> = {
  M01: [
    { label: 'Drgania przodu wrzeciona', source: 'sensor-p1', metric: 'rms', signal: 'vibration1' },
    { label: 'Drgania tyłu wrzeciona', source: 'sensor-p2', metric: 'rms', signal: 'vibration2' },
    { label: 'Temperatura wrzeciona', source: 'sensor-p1', metric: 'surfaceTemperature', signal: 'surface1' },
    { label: 'Przepływ chłodziwa', source: 'sensor-p3', metric: 'coolantFlow', signal: 'flow' },
    { label: 'Obroty wrzeciona', source: 'controller', metric: 'speed' },
    { label: 'Prąd wrzeciona', source: 'controller', metric: 'current', signal: 'current' },
  ],
  M02: [
    { label: 'Drgania silnika', source: 'sensor-p1', metric: 'rms', signal: 'vibration1' },
    { label: 'Drgania pompy', source: 'sensor-p2', metric: 'rms', signal: 'vibration2' },
    { label: 'Ciśnienie tłoczenia', source: 'sensor-p3', metric: 'dischargePressure', signal: 'pressure' },
    { label: 'Przepływ pompy', source: 'sensor-p4', metric: 'flow', signal: 'flow' },
    { label: 'Temperatura silnika', source: 'sensor-p1', metric: 'surfaceTemperature', signal: 'surface1' },
    { label: 'Prąd silnika', source: 'controller', metric: 'current', signal: 'current' },
  ],
  M03: [
    { label: 'Drgania silnika', source: 'sensor-p1', metric: 'rms', signal: 'vibration1' },
    { label: 'Drgania modułu śrubowego', source: 'sensor-p2', metric: 'rms', signal: 'vibration2' },
    { label: 'Temperatura oleju', source: 'sensor-p4', metric: 'oilTemperature', signal: 'oil' },
    { label: 'Ciśnienie wylotowe', source: 'sensor-p3', metric: 'outletPressure', signal: 'pressure' },
    { label: 'Prąd silnika', source: 'controller', metric: 'current', signal: 'current' },
    { label: 'Obroty sprężarki', source: 'controller', metric: 'speed' },
  ],
}

export function signalLabel(machineId: MachineId, signal: Signal): string {
  const priority = priorities[machineId].find((item) => item.signal === signal)
  if (priority) return priority.label
  if (signal === 'surface1') return 'Temperatura silnika'
  if (signal === 'surface2') return machineId === 'M01' ? 'Temperatura tyłu wrzeciona'
    : machineId === 'M02' ? 'Temperatura korpusu pompy' : 'Temperatura modułu śrubowego'
  return 'Udział pracy pod obciążeniem'
}

export const sourcesById = new Map<string, (typeof telemetrySources)[number]>(telemetrySources.map((source) => [source.sourceId, source]))

export function sourceLabel(sourceId: string): string {
  const source = sourcesById.get(sourceId)
  if (!source) return sourceId
  return source.port ? `P${source.port.number} · ${source.placement}` : source.sourceType
}

