import { describe, expect, it } from 'vitest'
import { telemetrySources } from '../src/domain/deviceInstances'
import { metricUnits, type MachineId, type Measurement, type MetricId } from '../src/domain/telemetry'
import { createDiagnosticEngine, type DiagnosticSnapshot } from '../src/diagnostics/engine'

const start = Date.UTC(2026, 0, 1)
const clock = (second: number) => start + second * 1000
const timestamp = (second: number) => new Date(clock(second)).toISOString()

function sample(
  machineId: MachineId, source: string, metricId: MetricId, value: Measurement['value'], second: number,
  overrides: Partial<Measurement> = {},
): Measurement {
  const instance = telemetrySources.find((item) => item.sourceId === `${machineId}:${source}`)
  if (!instance) throw new Error('Invalid test source')
  return {
    schemaVersion: 1, machineId, sourceId: instance.sourceId, componentId: instance.componentId, sourceType: instance.sourceType,
    metricId, value, unit: metricUnits[metricId], sourceTimestamp: timestamp(second), receivedTimestamp: timestamp(second),
    quality: 'GOOD', simulated: true, ...overrides,
  }
}

function vib(second: number, x: number | null, quality: Measurement['quality'] = 'GOOD') {
  return sample('M02', 'sensor-p1', 'vibrationVelocityRmsX', x, second, { quality })
}

function findAlarm(snapshot: DiagnosticSnapshot, id: string) {
  return snapshot.alarms.find((alarm) => alarm.id === id)
}

const vibrationAlarm = 'vibration1:high:ALARM'
const vibrationWarning = 'vibration1:high:WARNING'
const currentAlarm = 'current:high:ALARM'

function manualFrame(
  machineId: MachineId, second: number,
  { speed = machineId === 'M01' ? 8000 : machineId === 'M02' ? 1450 : 1500, state = 'RUNNING',
    v1 = 1.4, v2 = 1.5, axial = 0.6, t1 = 42, t2 = 41,
    current = machineId === 'M01' ? 18 : machineId === 'M02' ? 9 : 38,
    flow = machineId === 'M01' ? 12 : 120, pressure = machineId === 'M02' ? 4 : 8, oil = 85, duty = 0.65,
    operatingHours = second / 3600,
  } = {},
): Measurement[] {
  const make = (source: string, metric: MetricId, value: Measurement['value']) => sample(machineId, source, metric, value, second)
  const common = [
    make('controller', 'speed', speed), make('controller', 'operatingState', state), make('controller', 'current', current),
    make('controller', 'operatingHours', operatingHours),
    make('sensor-p1', 'vibrationVelocityRmsX', v1), make('sensor-p1', 'vibrationVelocityRmsY', 0.8),
    make('sensor-p1', 'vibrationVelocityRmsZ', axial), make('sensor-p1', 'surfaceTemperature', t1),
    make('sensor-p2', 'vibrationVelocityRmsX', v2), make('sensor-p2', 'vibrationVelocityRmsY', 0.8),
    make('sensor-p2', 'vibrationVelocityRmsZ', axial), make('sensor-p2', 'surfaceTemperature', t2),
  ]
  if (machineId === 'M01') return [...common, make('controller', 'load', 60), make('sensor-p3', 'coolantFlow', flow)]
  if (machineId === 'M02') return [...common, make('sensor-p3', 'dischargePressure', pressure), make('sensor-p4', 'flow', flow)]
  return [
    ...common, make('sensor-p3', 'outletPressure', pressure), make('sensor-p4', 'oilTemperature', oil),
    make('controller', 'loadedHours', operatingHours * duty), make('controller', 'unloadedHours', operatingHours * (1 - duty)),
  ]
}

describe('Thresholds with continuous evidence', () => {
  it('ignores a short spike and triggers only after the documented dwell from the first observation', () => {
    const engine = createDiagnosticEngine()
    engine.evaluate(clock(0), [vib(0, 7.1)])
    engine.evaluate(clock(1), [vib(1, 7.1)])
    expect(engine.evaluate(clock(2), [vib(2, 1)]).M02.alarms).toEqual([])
    for (let second = 3; second <= 5; second++) {
      expect(engine.evaluate(clock(second), [vib(second, 7.1)]).M02.alarms).toEqual([])
    }
    const result = engine.evaluate(clock(6), [vib(6, 7.1)]).M02
    expect(findAlarm(result, vibrationAlarm)).toMatchObject({ activatedAt: clock(6), verified: true, acknowledged: false })
    expect(result.severity).toBe('ALARM')
    expect(result.operatingState).toBe('UNKNOWN')
    expect(result.hypotheses).toEqual([])
  })

  it('requires 5 seconds for warning and 10 seconds below its recovery boundary', () => {
    const engine = createDiagnosticEngine()
    for (let second = 0; second < 5; second++) {
      expect(engine.evaluate(clock(second), [vib(second, 4.5)]).M02.alarms).toEqual([])
    }
    expect(findAlarm(engine.evaluate(clock(5), [vib(5, 4.5)]).M02, vibrationWarning)).toBeDefined()
    for (let second = 6; second <= 10; second++) {
      expect(findAlarm(engine.evaluate(clock(second), [vib(second, 4.2)]).M02, vibrationWarning)).toBeDefined()
    }
    for (let second = 11; second <= 20; second++) {
      expect(findAlarm(engine.evaluate(clock(second), [vib(second, 4)]).M02, vibrationWarning)).toBeDefined()
    }
    expect(engine.evaluate(clock(21), [vib(21, 4)]).M02.alarms).toEqual([])
  })

  it('applies the 6.5 mm/s alarm recovery boundary independently of warning and acknowledgment', () => {
    const engine = createDiagnosticEngine()
    for (let second = 0; second <= 5; second++) engine.evaluate(clock(second), [vib(second, 7.1)])
    expect(engine.acknowledge('M02', vibrationAlarm)).toBe(true)
    expect(findAlarm(engine.evaluate(clock(6), [vib(6, 6.6)]).M02, vibrationAlarm)?.acknowledged).toBe(true)
    for (let second = 7; second <= 16; second++) {
      expect(findAlarm(engine.evaluate(clock(second), [vib(second, 6.5)]).M02, vibrationAlarm)).toBeDefined()
    }
    const recovered = engine.evaluate(clock(17), [vib(17, 6.5)]).M02
    expect(findAlarm(recovered, vibrationAlarm)).toBeUndefined()
    expect(findAlarm(recovered, vibrationWarning)?.verified).toBe(true)
  })

  it.each(['MISSING', 'BAD', 'UNCERTAIN', 'implicit gap'] as const)('breaks pending dwell on %s', (loss) => {
    const engine = createDiagnosticEngine()
    engine.evaluate(clock(0), [vib(0, 8)])
    engine.evaluate(clock(1), [vib(1, 8)])
    engine.evaluate(clock(2), loss === 'implicit gap' ? [] : [vib(2, null, loss)])
    for (let second = 3; second < 6; second++) {
      expect(engine.evaluate(clock(second), [vib(second, 8)]).M02.alarms).toEqual([])
    }
    expect(findAlarm(engine.evaluate(clock(6), [vib(6, 8)]).M02, vibrationAlarm)?.verified).toBe(true)
  })

  it('starts fresh recovery after data loss and leaves the remembered alarm unverified', () => {
    const engine = createDiagnosticEngine()
    for (let second = 0; second <= 3; second++) engine.evaluate(clock(second), [vib(second, 8)])
    for (let second = 4; second <= 11; second++) engine.evaluate(clock(second), [vib(second, 2)])
    const lost = engine.evaluate(clock(12), [vib(12, null, 'MISSING')]).M02
    expect(findAlarm(lost, vibrationAlarm)).toMatchObject({ verified: false, activatedAt: clock(3) })
    for (let second = 13; second < 23; second++) {
      expect(findAlarm(engine.evaluate(clock(second), [vib(second, 2)]).M02, vibrationAlarm)?.verified).toBe(false)
    }
    expect(engine.evaluate(clock(23), [vib(23, 2)]).M02.alarms).toEqual([])
  })

  it('rejects duplicate, delayed older and malformed measurements without overwriting current evidence', () => {
    const engine = createDiagnosticEngine()
    const key = 'M02:sensor-p1/vibrationVelocityRmsX'
    engine.evaluate(clock(1), [vib(1, 6)])
    const duplicate = engine.evaluate(clock(2), [
      { ...vib(0, 12), receivedTimestamp: timestamp(2) }, { ...vib(1, 19), receivedTimestamp: timestamp(2) },
      { ...vib(2, 18), componentId: 'wrong' },
    ]).M02
    expect(duplicate.data.channels.find((channel) => channel.key === key)?.current?.sample.value).toBe(6)
    const badUnit = engine.evaluate(clock(3), [{ ...vib(3, 5), unit: 'm/s²' }]).M02
    expect(badUnit.data.channels.find((channel) => channel.key === key)).toMatchObject({
      quality: 'BAD', current: null, lastGood: { sample: { value: 6 } },
    })
  })

  it('scales M02 flow thresholds with observed speed and suppresses low pressure and flow during startup', () => {
    const engine = createDiagnosticEngine()
    const first = engine.evaluate(clock(0), manualFrame('M02', 0, { speed: 725, flow: 60 })).M02
    expect(first.bands.find(({ configured }) => configured.signal === 'flow')?.effective?.levels.ALARM.trigger).toBe(36)
    for (let second = 1; second <= 7; second++) {
      const state = engine.evaluate(clock(second), manualFrame('M02', second, { flow: 1, pressure: 1, state: 'STARTING' })).M02
      expect(state.alarms).toEqual([])
      expect(state.severity).toBe('UNKNOWN')
    }
  })

  it('uses the maximum valid RMS axis and does not add dwell by re-evaluating the same samples', () => {
    const engine = createDiagnosticEngine()
    const high = (second: number) => sample('M01', 'sensor-p1', 'vibrationVelocityRmsY', 4.5, second)
    engine.evaluate(clock(0), [high(0)])
    expect(engine.evaluate(clock(3), [high(0)]).M01.alarms).toEqual([])
    for (let second = 4; second <= 7; second++) {
      engine.evaluate(clock(second), [high(second), sample('M01', 'sensor-p1', 'vibrationVelocityRmsX', null, second, { quality: 'BAD' })])
    }
    const result = engine.evaluate(clock(7)).M01
    expect(findAlarm(result, vibrationAlarm)).toMatchObject({
      verified: true, activatedAt: clock(7), evidence: [{ sample: { metricId: 'vibrationVelocityRmsY', value: 4.5 } }],
    })
    expect(result.data.complete).toBe(false)
  })
})

describe('Availability and independent diagnoses', () => {
  it('ages current readings at 3 and 10 seconds and retains the PLC alarm after a sensor outage', () => {
    const engine = createDiagnosticEngine()
    for (let second = 0; second <= 3; second++) {
      engine.evaluate(clock(second), manualFrame('M02', second, { v1: 8, current: 13 }))
    }
    const plc = (second: number) => manualFrame('M02', second, { current: 13 }).filter(({ sourceType }) => sourceType === 'PLC')
    for (let second = 4; second <= 6; second++) engine.evaluate(clock(second), plc(second))
    const stale = engine.evaluate(clock(6)).M02
    expect(findAlarm(stale, vibrationAlarm)?.verified).toBe(false)
    expect(findAlarm(stale, currentAlarm)?.verified).toBe(true)
    expect(stale).toMatchObject({ severity: 'ALARM', operatingState: 'RUNNING', healthIndex: null, data: { complete: false } })
    expect(stale.dataEvents[0]?.channels).toContainEqual(expect.objectContaining({
      metricId: 'vibrationVelocityRmsX', quality: 'STALE', current: null, lastGood: { key: 'M02:sensor-p1/vibrationVelocityRmsX', at: clock(3), sample: expect.anything() },
    }))
    const missing = engine.evaluate(clock(13)).M02
    expect(missing).toMatchObject({ severity: 'UNKNOWN', operatingState: 'UNKNOWN', healthIndex: null })
    expect(findAlarm(missing, vibrationAlarm)?.verified).toBe(false)
    expect(missing.data.channels.find(({ key }) => key === 'M02:sensor-p1/vibrationVelocityRmsX')?.quality).toBe('MISSING')
  })

  it('preserves a separately supported sensor alarm and cannot clear an alarm with an unavailable high axis', () => {
    const engine = createDiagnosticEngine()
    for (let second = 0; second <= 3; second++) {
      engine.evaluate(clock(second), manualFrame('M02', second, { v1: 8, v2: 8 }))
    }
    const restored = Array.from({ length: 16 }, (_, index) => {
      const second = index + 4
      const rows = manualFrame('M02', second, { v2: 8 }).filter(({ sourceId, metricId }) =>
        sourceId !== 'M02:sensor-p1' || metricId !== 'vibrationVelocityRmsX')
      return engine.evaluate(clock(second), rows).M02
    }).at(-1)
    expect(restored?.alarms).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: vibrationAlarm, verified: false }),
      expect.objectContaining({ id: 'vibration2:high:ALARM', verified: true }),
    ]))
    expect(restored).toMatchObject({ severity: 'ALARM', healthIndex: null })
  })

  it('computes health only on complete applicable inputs and caps a critical result', () => {
    const engine = createDiagnosticEngine()
    const ready = engine.evaluate(clock(0), [...manualFrame('M02', 0), ...manualFrame('M01', 0), ...manualFrame('M03', 0)])
    expect(ready.M01).toMatchObject({ severity: 'NORMAL', healthIndex: 100 })
    expect(ready.M02).toMatchObject({ severity: 'NORMAL', healthIndex: 100 })
    expect(ready.M03).toMatchObject({ severity: 'UNKNOWN', healthIndex: null })
    for (let second = 1; second <= 4; second++) engine.evaluate(clock(second), manualFrame('M02', second, { v1: 8 }))
    expect(engine.evaluate(clock(4)).M02).toMatchObject({ severity: 'ALARM', healthIndex: 40 })
    for (let second = 5; second <= 15; second++) engine.evaluate(clock(second), manualFrame('M02', second))
    expect(engine.evaluate(clock(15)).M02).toMatchObject({ severity: 'NORMAL', healthIndex: 100, alarms: [] })
    const unrated = createDiagnosticEngine({ ratedCurrentA: { M02: null } })
    for (let second = 0; second <= 6; second++) unrated.evaluate(clock(second), manualFrame('M02', second, { current: 30 }))
    expect(unrated.evaluate(clock(6)).M02).toMatchObject({ severity: 'NORMAL', healthIndex: null, alarms: [] })
  })
})

describe('Explainable hypotheses and trends', () => {
  it('correlates local heat and vibration, and distinguishes restriction from cavitation', () => {
    const engine = createDiagnosticEngine()
    for (let second = 0; second <= 12; second++) {
      engine.evaluate(clock(second), manualFrame('M02', second, { v1: 8, t1: 66, flow: 65, pressure: 6.1 }))
    }
    const restricted = engine.evaluate(clock(12)).M02.hypotheses
    expect(restricted).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'R001', recommendation: expect.stringContaining('technik') }),
      expect.objectContaining({ id: 'R005', evidence: expect.arrayContaining([expect.objectContaining({ sample: expect.objectContaining({ metricId: 'speed' }) })]) }),
    ]))
    expect(restricted.map(({ id }) => id)).not.toContain('R004')
    const oscillating = createDiagnosticEngine()
    for (let second = 0; second <= 12; second++) {
      oscillating.evaluate(clock(second), manualFrame('M02', second, {
        v2: 8, flow: second % 2 ? 80 : 87, pressure: second % 2 ? 3.2 : 3.8,
      }))
    }
    expect(oscillating.evaluate(clock(12)).M02.hypotheses.map(({ id }) => id)).toContain('R004')
  })

  it('uses additional CNC and compressor evidence for coolant, cooling and lubrication hypotheses', () => {
    const engine = createDiagnosticEngine()
    for (let second = 0; second <= 4; second++) {
      engine.evaluate(clock(second), [
        ...manualFrame('M01', second, { flow: 6 }),
        ...manualFrame('M03', second, { oil: 105, v2: 7.1 }),
      ])
    }
    expect(engine.evaluate(clock(4)).M01.hypotheses.map(({ id }) => id)).toContain('R011')
    expect(engine.evaluate(clock(4)).M03.hypotheses.map(({ id }) => id)).toEqual(expect.arrayContaining(['R007', 'R012']))
  })

  it('requires both locations and an axial observation for misalignment, and current plus heat for overload', () => {
    const engine = createDiagnosticEngine()
    for (let second = 0; second <= 4; second++) {
      engine.evaluate(clock(second), manualFrame('M02', second, { v1: 8, v2: 8, axial: 5, current: 13, t2: 65 }))
    }
    const result = engine.evaluate(clock(4)).M02
    expect(result.hypotheses.map(({ id }) => id)).toEqual(expect.arrayContaining(['R002', 'R006']))
  })

  it('derives duty from one minute of counters, maintains pressure evidence and rejects rollback', () => {
    const engine = createDiagnosticEngine()
    for (let second = 0; second <= 63; second++) engine.evaluate(clock(second), manualFrame('M03', second, { duty: 0.96 }))
    const result = engine.evaluate(clock(63)).M03
    expect(findAlarm(result, 'duty:high:ALARM')?.verified).toBe(true)
    expect(result.hypotheses).toContainEqual(expect.objectContaining({
      id: 'R008', evidence: expect.arrayContaining([
        expect.objectContaining({ at: clock(2), sample: expect.objectContaining({ metricId: 'loadedHours' }) }),
        expect.objectContaining({ at: clock(63), sample: expect.objectContaining({ metricId: 'outletPressure' }) }),
      ]),
    }))
    const rollback = engine.evaluate(clock(64), manualFrame('M03', 64, { duty: 0.96, operatingHours: 0 })).M03
    expect(findAlarm(rollback, 'duty:high:ALARM')?.verified).toBe(false)
    expect(rollback.hypotheses.map(({ id }) => id)).not.toContain('R008')
  })

  it('requires comparable continuous observations for trends and multiple speeds for imbalance', () => {
    const engine = createDiagnosticEngine()
    for (let second = 0; second <= 20; second++) {
      engine.evaluate(clock(second), manualFrame('M02', second, { v1: 1.3 + second * 0.08 }))
    }
    const growth = engine.evaluate(clock(20)).M02
    expect(growth.trends).toContainEqual(expect.objectContaining({ signal: 'vibration1', deteriorating: true }))
    expect(growth.hypotheses.map(({ id }) => id)).toContain('R009')
    expect(growth.hypotheses.map(({ id }) => id)).not.toContain('R003')
    const reset = engine.evaluate(clock(21), manualFrame('M02', 21, { v1: 2.98, operatingHours: 0 })).M02
    expect(reset.trends).toEqual([])
    const gap = engine.evaluate(clock(23), manualFrame('M02', 23, { v1: 3.1 })).M02
    expect(gap.trends).toEqual([])

    const speeds = createDiagnosticEngine()
    for (let second = 0; second <= 8; second++) {
      speeds.evaluate(clock(second), manualFrame('M02', second, { speed: second < 4 ? 1000 : 1450, v1: second < 4 ? 2 : 8 }))
    }
    expect(speeds.evaluate(clock(8)).M02.hypotheses.map(({ id }) => id)).toContain('R003')
  })
})
