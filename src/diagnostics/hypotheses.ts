import type { MachineId } from '../domain/telemetry'
import { diagnosticTiming, type Band, type Direction, type SignalId } from './config'
import type { Observation, Reading, SignalInputs, Signals } from './observations'
import { exceeds, type ActiveAlarm } from './temporal'
import type { Trend, TrendAnalysis } from './trends'

export interface Hypothesis {
  id: `R${string}`
  title: string
  recommendation: string
  evidence: readonly Reading[]
}

export function inferHypotheses(
  machine: MachineId, inputs: SignalInputs, signals: Signals,
  bands: readonly { effective: Band | null; observation: Observation | null }[],
  alarms: readonly ActiveAlarm[], trends: readonly Trend[], analysis: TrendAnalysis, ratedCurrent: number | null,
): Hypothesis[] {
  const findings: Hypothesis[] = []
  function match(signal: SignalId, direction: Direction = 'high'): Observation | undefined {
    const assessment = bands.find(({ effective }) => effective?.signal === signal && effective.direction === direction)
    const observation = assessment?.observation
    const band = assessment?.effective
    if (observation && band && exceeds(observation.value, band.levels.WARNING.trigger, direction)
      && alarms.some((alarm) => alarm.signal === signal && alarm.direction === direction && alarm.verified)) return observation
  }
  function add(id: Hypothesis['id'], title: string, action: string, group: readonly (Observation | undefined)[], extra: readonly Reading[] = []) {
    const observations = group.filter((item) => item !== undefined)
    const times = observations.map(({ at }) => at)
    const evidence = [...observations.flatMap((item) => item.evidence), ...extra]
    if (observations.length !== group.length || Math.max(...times) - Math.min(...times) > diagnosticTiming.maxGapMs
      || evidence.length === 0 || !evidence.every(({ sample }) => sample.simulated === evidence[0]?.sample.simulated)) return
    findings.push({
      id, title, recommendation: `Uprawniony technik: ${action}`,
      evidence: [...new Map(evidence.map((item) => [`${item.key}/${item.at}`, item])).values()],
    })
  }

  const [v1, v2, t1, t2, current, oil] = [
    match('vibration1'), match('vibration2'), match('surface1'), match('surface2'), match('current'), match('oil'),
  ]
  for (const [vibration, temperature] of [[v1, t1], [v2, t2]]) {
    add('R001', 'Możliwe zużycie łożyska', 'sprawdzić łożysko, mocowanie i warunki smarowania we wskazanym punkcie.', [vibration, temperature])
  }

  const axial = [v1, v2].flatMap((observation) => observation?.evidence.filter(({ sample }) =>
    sample.metricId === 'vibrationVelocityRmsZ' && Number(sample.value) >= observation.value * 0.6) ?? [])
  if (axial.length > 0) {
    add('R002', 'Możliwa niewspółosiowość', 'potwierdzić orientację osi pomiarowych i sprawdzić osiowanie oraz mocowania.', [v1, v2], axial)
  }
  for (const [signal, observation] of [['vibration1', v1], ['vibration2', v2]] as const) {
    if (!observation) continue
    const evidence = analysis.speedDependence(signal)
    if (evidence.length) {
      add('R003', 'Możliwe niewyważenie zależne od prędkości', 'sprawdzić wyważenie i wykluczyć rezonans przy porównywalnym obciążeniu.', [observation], evidence)
    }
  }

  const flowLow = match('flow', 'low')
  if (machine === 'M02') {
    const pressureFluctuation = analysis.fluctuation('pressure', 0.4)
    const flowFluctuation = analysis.fluctuation('flow', 5)
    if (pressureFluctuation.length && flowFluctuation.length) {
      add('R004', 'Możliwa kawitacja', 'sprawdzić warunki ssania, dostępny NPSH i źródła niestabilności przepływu.', [v2, signals.pressure, signals.flow],
        [...pressureFluctuation, ...flowFluctuation])
    }
    add('R005', 'Możliwa restrykcja tłoczenia', 'sprawdzić położenie zaworów i drożność toru tłocznego.', [flowLow, match('pressure')])
  }
  if (machine === 'M01' && flowLow) {
    add('R011', 'Możliwe ograniczenie dopływu chłodziwa', 'sprawdzić filtr, przewody oraz pompę obiegu narzędzia.', [flowLow])
  }

  const warm = [t1, t2, oil].find((item) => item && current && Math.abs(item.at - current.at) <= diagnosticTiming.maxGapMs)
  add('R006', 'Możliwe przeciążenie', 'porównać prąd i temperatury z warunkami pracy oraz dokumentacją napędu.', [current, warm])

  if (machine === 'M03') {
    const loadProxy = signals.current
    if (ratedCurrent !== null && loadProxy && loadProxy.value > 0 && loadProxy.value < ratedCurrent && inputs.operatingState === 'RUNNING') {
      const fan = inputs.read('controller', 'fanState')
      add('R007', 'Możliwe pogorszenie chłodzenia oleju', 'sprawdzić wentylator, wymiennik oraz przepływ powietrza.',
        [oil, loadProxy], fan && oil && Math.abs(fan.at - oil.at) <= diagnosticTiming.maxGapMs
          && fan.sample.simulated === oil.evidence[0]?.sample.simulated ? [fan] : [])
    }
    const pressure = signals.pressure
    const low = bands.find(({ effective }) => effective?.signal === 'pressure' && effective.direction === 'low')?.effective
    const high = bands.find(({ effective }) => effective?.signal === 'pressure' && effective.direction === 'high')?.effective
    if (pressure && low && high && pressure.value > low.levels.WARNING.trigger && pressure.value < high.levels.WARNING.trigger) {
      add('R008', 'Możliwa nieszczelność lub zwiększony pobór powietrza', 'sprawdzić pobór i szczelność instalacji sprężonego powietrza.',
        [match('duty'), pressure])
    }
    add('R012', 'Możliwy problem ze smarowaniem lub modułem śrubowym', 'sprawdzić stan i obieg oleju oraz moduł śrubowy.', [oil, v2])
  }

  for (const trend of trends.filter(({ deteriorating }) => deteriorating)) {
    add('R009', 'Trend oddalający się od wartości bazowej', 'porównać trend przy podobnych obrotach i obciążeniu oraz zaplanować kontrolę punktu.',
      [], trend.evidence)
  }
  return findings
}
