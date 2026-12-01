import type { Measurement, MetricId, OperatingState, Quality } from '../domain/telemetry'

export const severityLabels = { UNKNOWN: 'Nieznana', NORMAL: 'Norma', WARNING: 'Ostrzeżenie', ALARM: 'Alarm' } as const
export const operatingLabels: Record<OperatingState, string> = {
  RUNNING: 'Pracuje', STOPPED: 'Postój', STARTING: 'Rozruch', STOPPING: 'Zatrzymywanie', IDLE: 'Bieg jałowy', UNKNOWN: 'Nieznany',
}
const numberFormatter = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 2 })
export const numberText = (value: number) => numberFormatter.format(value)

export const qualityLabels: Record<Quality, string> = {
  GOOD: 'Poprawny', BAD: 'Nieprawidłowy', UNCERTAIN: 'Niepewny', STALE: 'Przeterminowany', MISSING: 'Brak danych',
}

export const metricLabels: Record<MetricId, string> = {
  vibrationVelocityRmsX: 'Drgania RMS · oś X', vibrationVelocityRmsY: 'Drgania RMS · oś Y', vibrationVelocityRmsZ: 'Drgania RMS · oś Z',
  accelerationX: 'Przyspieszenie · oś X', accelerationY: 'Przyspieszenie · oś Y', accelerationZ: 'Przyspieszenie · oś Z',
  surfaceTemperature: 'Temperatura powierzchni', coolantTemperature: 'Temperatura chłodziwa', fluidTemperature: 'Temperatura medium',
  oilTemperature: 'Temperatura oleju', coolantFlow: 'Przepływ chłodziwa', flow: 'Przepływ', dischargePressure: 'Ciśnienie tłoczenia',
  outletPressure: 'Ciśnienie wylotowe', current: 'Prąd', voltage: 'Napięcie', power: 'Moc elektryczna', speed: 'Prędkość obrotowa',
  load: 'Obciążenie', torque: 'Moment obrotowy', energy: 'Energia', frequency: 'Częstotliwość',
  operatingHours: 'Czas pracy', loadedHours: 'Czas pod obciążeniem', unloadedHours: 'Czas bez obciążenia',
  cycles: 'Liczba cykli', starts: 'Liczba rozruchów', fanState: 'Stan wentylatora', operatingState: 'Stan pracy', alarms: 'Alarmy sterownika',
}

const counterFormatter = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 5 })
const timeFormatter = new Intl.DateTimeFormat('pl-PL', { dateStyle: 'short', timeStyle: 'medium' })
export const timeText = (value: string | number) => timeFormatter.format(new Date(value))

export function measurementText(sample: Readonly<Measurement>): string {
  const { value, metricId, unit } = sample
  if (value === null) return 'Brak wartości'
  if (typeof value === 'boolean') return value ? 'Włączony' : 'Wyłączony'
  if (metricId === 'operatingState') return operatingLabels[value as OperatingState] ?? String(value)
  if (metricId === 'alarms') return value === '[]' ? 'Brak alarmów sterownika' : String(value)
  if (typeof value !== 'number') return value
  const formatted = unit === 'h' || unit === 'kWh' ? counterFormatter.format(value) : numberText(value)
  return unit ? `${formatted} ${unit}` : formatted
}
