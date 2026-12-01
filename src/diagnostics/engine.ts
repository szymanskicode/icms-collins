import type { MachineId, Measurement, OperatingState, Quality } from '../domain/telemetry'
import { demoRatedCurrentA, diagnosticBands, healthWeights, pumpReferenceRpm, type Band, type Group, type Level } from './config'
import { inferHypotheses, type Hypothesis } from './hypotheses'
import { aligned, createChannels, observe, readSignals, type ChannelStatus, type Observation, type Reading, type SignalInputs } from './observations'
import { bandId, levels, newTier, updateDuty, updateTier, type ActiveAlarm, type DutyHistory } from './temporal'
import { createTrendAnalysis, type Trend } from './trends'

export type DiagnosticSeverity = 'UNKNOWN' | 'NORMAL' | Level

export interface DataQualityEvent {
  id: 'R010'
  title: string
  recommendation: string
  channels: readonly ChannelStatus[]
}

interface BandAssessment {
  configured: Band
  effective: Band | null
  observation: Observation | null
}

export interface DiagnosticSnapshot {
  machineId: MachineId
  assessedAt: number
  operatingState: OperatingState
  severity: DiagnosticSeverity
  data: {
    channels: readonly ChannelStatus[]
    counts: Readonly<Record<Quality, number>>
    requiredGood: number
    requiredTotal: number
    complete: boolean
  }
  bands: readonly BandAssessment[]
  alarms: readonly ActiveAlarm[]
  hypotheses: readonly Hypothesis[]
  dataEvents: readonly DataQualityEvent[]
  trends: readonly Trend[]
  healthIndex: number | null
}

interface DiagnosticOptions {
  ratedCurrentA?: Partial<Record<MachineId, number | null>>
}

const machineIds = ['M02', 'M01', 'M03'] as const

function assessBand(machine: MachineId, configured: Band, inputs: SignalInputs): BandAssessment {
  const { signal, runningOnly } = configured
  const signalObservation = inputs.signals[signal]
  if (!signalObservation || (runningOnly && (inputs.operatingState !== 'RUNNING' || !inputs.operating))) {
    return { configured, effective: machine === 'M02' && signal === 'flow' ? null : configured, observation: null }
  }
  let effective = configured
  const evidence = [...signalObservation.evidence]
  if (runningOnly && inputs.operating && signal !== 'duty') evidence.push(inputs.operating)
  if (machine === 'M02' && signal === 'flow') {
    const rpm = Number(inputs.speed?.sample.value)
    if (!inputs.speed || rpm <= 0) return { configured, effective: null, observation: null }
    evidence.push(inputs.speed)
    const ratio = rpm / pumpReferenceRpm
    const scale = (level: Level) => ({
      ...configured.levels[level],
      trigger: configured.levels[level].trigger * ratio,
      clear: configured.levels[level].clear * ratio,
    })
    effective = { ...configured, levels: { WARNING: scale('WARNING'), ALARM: scale('ALARM') } }
  }
  if (runningOnly && signal !== 'duty' && !aligned(evidence)) return { configured, effective, observation: null }
  const observation = runningOnly && signal !== 'duty'
    ? observe(signalObservation.value, evidence, signalObservation.primary) : signalObservation
  return { configured, effective, observation }
}

function healthIndex(bands: readonly BandAssessment[], severity: DiagnosticSeverity, complete: boolean): number | null {
  if (!complete || severity === 'UNKNOWN' || !bands.some(({ configured }) => configured.group === 'electrical')) return null
  const deviations: Record<Group, number> = { mechanical: 0, electrical: 0, process: 0 }
  for (const { effective, observation } of bands) {
    if (!effective || !observation) return null
    const { group, levels } = effective
    const start = levels.WARNING.clear
    const end = levels.ALARM.trigger
    const deviation = (observation.value - start) / (end - start)
    deviations[group] = Math.max(deviations[group], Math.min(1, deviation))
  }
  const loss = deviations.mechanical * healthWeights.mechanical + deviations.electrical * healthWeights.electrical
    + deviations.process * healthWeights.process
  const ceiling = severity === 'ALARM' ? 40 : severity === 'WARNING' ? 70 : 100
  return Math.min(ceiling, Math.round(100 * (1 - loss)))
}

function forMachine(machineId: MachineId, ratedCurrent: number | null) {
  const channels = createChannels(machineId)
  const bands = diagnosticBands(machineId, ratedCurrent).map((band) => ({
    band, key: bandId(band), tiers: { WARNING: newTier(), ALARM: newTier() },
  }))
  const trendAnalysis = createTrendAnalysis(machineId)
  const duty: DutyHistory = []
  let previousHours: Reading | null = null
  let previousStarts: Reading | null = null

  function evaluate(now: number): DiagnosticSnapshot {
    const channelMap = channels.snapshot(now)
    const inputs = readSignals(machineId, channelMap)
    const hours = inputs.read('controller', 'operatingHours')
    const starts = inputs.read('controller', 'starts')
    if ((hours && previousHours && Number(hours.sample.value) < Number(previousHours.sample.value))
      || (starts && previousStarts && starts.sample.value !== previousStarts.sample.value)) {
      trendAnalysis.reset()
      duty.length = 0
    }
    previousHours = hours ?? previousHours
    previousStarts = starts ?? previousStarts

    if (machineId === 'M03') {
      const observation = updateDuty(duty, inputs, now)
      if (observation) inputs.signals.duty = observation
    }
    trendAnalysis.update(inputs, inputs.signals, now)
    const trends = trendAnalysis.trends()
    const assessments: BandAssessment[] = []
    const alarms: ActiveAlarm[] = []
    for (const { band, tiers } of bands) {
      const assessment = assessBand(machineId, band, inputs)
      assessments.push(assessment)
      for (const level of levels) {
        updateTier(tiers[level], band, level, assessment.effective?.levels[level] ?? band.levels[level],
          assessment.observation ?? undefined, now)
      }
      const alarm = tiers.ALARM.active
      const warning = tiers.WARNING.active
      if (alarm) alarms.push({ ...alarm })
      if (warning && (!alarm || (warning.verified && !alarm.verified))) alarms.push({ ...warning })
    }
    const statuses = [...channelMap.values()]
    const counts: Record<Quality, number> = { GOOD: 0, BAD: 0, UNCERTAIN: 0, STALE: 0, MISSING: 0 }
    for (const { quality } of statuses) counts[quality]++
    const requiredReadings = inputs.required.map((key) => channelMap.get(key)?.current ?? null)
    const requiredGood = requiredReadings.filter(Boolean).length
    const coherent = requiredReadings.every((reading) => reading?.sample.simulated === requiredReadings[0]?.sample.simulated)
    const complete = requiredGood === requiredReadings.length && coherent
    const ready = complete && inputs.operatingState === 'RUNNING' && Number(inputs.speed?.sample.value) > 0
      && assessments.every(({ observation }) => observation !== null)
    const severity = alarms.some(({ level, verified }) => verified && level === 'ALARM') ? 'ALARM'
      : alarms.some(({ verified }) => verified) ? 'WARNING' : ready && alarms.length === 0 ? 'NORMAL' : 'UNKNOWN'
    const problems = statuses.filter(({ quality }) => quality !== 'GOOD')
    const hypotheses = inferHypotheses(machineId, inputs, inputs.signals, assessments, alarms, trends, trendAnalysis, ratedCurrent)
    const dataEvents: DataQualityEvent[] = problems.length ? [{
      id: 'R010', title: 'Niepełne lub niewiarygodne dane pomiarowe',
      recommendation: 'Uprawniony technik: sprawdzić dostępność źródła, jakość próbki i znaczniki czasu.',
      channels: problems,
    }] : []

    return {
      machineId, assessedAt: now, operatingState: inputs.operatingState, severity, alarms, hypotheses, dataEvents, trends,
      bands: assessments,
      data: { channels: statuses, counts, requiredGood, requiredTotal: requiredReadings.length, complete },
      healthIndex: healthIndex(assessments, severity, ready && alarms.every(({ verified }) => verified)),
    }
  }

  return {
    accept: channels.accept,
    evaluate,
    acknowledge(id: string): boolean {
      for (const { tiers } of bands) {
        for (const level of levels) {
          const current = tiers[level].active
          if (current?.id === id) {
            tiers[level].active = { ...current, acknowledged: true }
            return true
          }
        }
      }
      return false
    },
  }
}

export function createDiagnosticEngine({ ratedCurrentA = {} }: DiagnosticOptions = {}) {
  function initialize(machineId: MachineId) {
    const override = ratedCurrentA[machineId]
    const rating = override === undefined ? demoRatedCurrentA[machineId] : override
    if (rating !== null && (!Number.isFinite(rating) || rating <= 0)) throw new RangeError('Invalid rated current')
    return forMachine(machineId, rating)
  }
  const machines = { M02: initialize('M02'), M01: initialize('M01'), M03: initialize('M03') }
  let previousTime = -Infinity

  function collect(now: number): Record<MachineId, DiagnosticSnapshot> {
    previousTime = now
    return { M02: machines.M02.evaluate(now), M01: machines.M01.evaluate(now), M03: machines.M03.evaluate(now) }
  }

  return {
    evaluate(now: number, delivered: readonly Readonly<Measurement>[] = []): Record<MachineId, DiagnosticSnapshot> {
      if (!Number.isSafeInteger(now) || now < previousTime) throw new RangeError('Diagnostic time must be monotonic epoch milliseconds')
      const batches = new Map<number, Readonly<Measurement>[]>()
      for (const sample of delivered) {
        const received = Date.parse(sample.receivedTimestamp)
        if (!Number.isFinite(received) || received > now || !machineIds.includes(sample.machineId)) continue
        const at = Math.max(received, previousTime)
        const batch = batches.get(at) ?? []
        batch.push(sample)
        batches.set(at, batch)
      }
      let snapshot: Record<MachineId, DiagnosticSnapshot> | undefined
      for (const [at, batch] of [...batches].sort(([first], [second]) => first - second)) {
        for (const sample of batch) machines[sample.machineId].accept(sample, at)
        snapshot = collect(at)
      }
      return snapshot && previousTime === now ? snapshot : collect(now)
    },
    acknowledge(machineId: MachineId, alarmId: string): boolean {
      return machines[machineId].acknowledge(alarmId)
    },
  }
}
