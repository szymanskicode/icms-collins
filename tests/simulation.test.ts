import { describe, expect, it } from 'vitest'
import { telemetrySources } from '../src/domain/deviceInstances'
import { machineConfigurations } from '../src/domain/machines'
import { metricUnits, type MachineId, type MetricId } from '../src/domain/telemetry'
import { createSimulation, type Simulation, type SimulationControl } from '../src/simulation/engine'

const machineIds = ['M02', 'M01', 'M03'] as const
type FaultCase = readonly [MachineId, SimulationControl['id'], string, MetricId, 'up' | 'down' | 'off']
const faultCases: readonly FaultCase[] = [
  ['M02', 'motorBearingWear', 'sensor-p1', 'vibrationVelocityRmsX', 'up'],
  ['M02', 'pumpBearingWear', 'sensor-p2', 'vibrationVelocityRmsX', 'up'],
  ['M02', 'misalignment', 'sensor-p2', 'vibrationVelocityRmsZ', 'up'],
  ['M02', 'cavitation', 'sensor-p4', 'flow', 'down'],
  ['M02', 'dischargeRestriction', 'sensor-p3', 'dischargePressure', 'up'],
  ['M02', 'overload', 'controller', 'current', 'up'],
  ['M02', 'blockedDischarge', 'sensor-p4', 'flow', 'off'],
  ['M01', 'frontBearingWear', 'sensor-p1', 'vibrationVelocityRmsX', 'up'],
  ['M01', 'rearBearingWear', 'sensor-p2', 'vibrationVelocityRmsX', 'up'],
  ['M01', 'imbalance', 'sensor-p2', 'vibrationVelocityRmsY', 'up'],
  ['M01', 'overload', 'controller', 'current', 'up'],
  ['M01', 'coolantRestriction', 'sensor-p3', 'coolantFlow', 'down'],
  ['M01', 'coolantPumpFailure', 'sensor-p3', 'coolantFlow', 'off'],
  ['M03', 'motorBearingWear', 'sensor-p1', 'vibrationVelocityRmsX', 'up'],
  ['M03', 'screwWear', 'sensor-p2', 'vibrationVelocityRmsX', 'up'],
  ['M03', 'coolerFouling', 'sensor-p4', 'oilTemperature', 'up'],
  ['M03', 'lubrication', 'sensor-p4', 'oilTemperature', 'up'],
  ['M03', 'pneumaticLeak', 'controller', 'loadedHours', 'up'],
  ['M03', 'overload', 'controller', 'current', 'up'],
  ['M03', 'fanFailure', 'controller', 'fanState', 'off'],
]

function reading(simulation: Simulation, id: MachineId, source: string, metric: MetricId) {
  const sample = simulation.getLatest(id).find(({ sourceId, metricId }) =>
    sourceId === `${id}:${source}` && metricId === metric)
  if (!sample) throw new Error(`Missing sample: ${id} ${source} ${metric}`)
  return sample
}

function numberReading(simulation: Simulation, id: MachineId, source: string, metric: MetricId): number {
  const { value, quality } = reading(simulation, id, source, metric)
  if (typeof value !== 'number' || quality !== 'GOOD') throw new Error(`Invalid numeric sample: ${id} ${source} ${metric}`)
  return value
}

describe('Physical fault effects', () => {
  it('covers every configured degradation and binary fault', () => {
    const expected = machineIds.flatMap((id) => machineConfigurations[id].faults.map((fault) => `${id}:${fault.id}`))
    expect(faultCases.map(([id, fault]) => `${id}:${fault}`).sort()).toEqual(expected.sort())
  })

  it.each(faultCases)('%s %s changes %s %s', (id, faultId, source, metric, effect) => {
    const baseline = createSimulation()
    const damaged = createSimulation()
    const fault = damaged.getControls(id).find(({ id }) => id === faultId)
    if (!fault) throw new Error('Missing fault configuration')
    damaged.setFault(id, faultId, fault.kind === 'severity' ? 100 : true)
    baseline.advance(60)
    damaged.advance(60)
    if (effect === 'off') {
      expect(reading(damaged, id, source, metric)).toMatchObject({
        quality: 'GOOD', value: metric === 'fanState' ? false : 0,
      })
      expect(reading(baseline, id, source, metric).value).not.toBe(reading(damaged, id, source, metric).value)
    } else {
      const healthy = numberReading(baseline, id, source, metric)
      const faulty = numberReading(damaged, id, source, metric)
      if (effect === 'up') expect(faulty).toBeGreaterThan(healthy)
      else expect(faulty).toBeLessThan(healthy)
    }
  })

  it('maintains compressor pressure with spare capacity while duty and energy rise', () => {
    const baseline = createSimulation()
    const leaking = createSimulation()
    leaking.setFault('M03', 'pneumaticLeak', 50)
    baseline.advance(60)
    leaking.advance(60)
    expect(numberReading(leaking, 'M03', 'sensor-p3', 'outletPressure')).toBe(numberReading(baseline, 'M03', 'sensor-p3', 'outletPressure'))
    expect(numberReading(leaking, 'M03', 'controller', 'energy')).toBeGreaterThan(numberReading(baseline, 'M03', 'controller', 'energy'))
    leaking.setFault('M03', 'pneumaticLeak', 100)
    leaking.advance()
    expect(numberReading(leaking, 'M03', 'sensor-p3', 'outletPressure')).toBeLessThan(7)
  })

  it('bounds simultaneous faults and marks out-of-range surface measurements BAD', () => {
    const simulation = createSimulation()
    for (const id of machineIds) {
      for (const control of simulation.getControls(id)) simulation.setFault(id, control.id, control.kind === 'severity' ? 100 : true)
    }
    simulation.advance(360)
    for (const id of machineIds) {
      expect(simulation.getLatest(id).every(({ value }) => typeof value !== 'number' || (Number.isFinite(value) && value >= 0))).toBe(true)
    }
    expect(reading(simulation, 'M01', 'sensor-p1', 'surfaceTemperature')).toMatchObject({ quality: 'BAD', value: null })
    expect(numberReading(simulation, 'M02', 'sensor-p3', 'dischargePressure')).toBeCloseTo(7, 1)
    expect(numberReading(simulation, 'M02', 'sensor-p4', 'flow')).toBe(0)
    expect(simulation.getHistory('M01', 'M01:sensor-p1', 'surfaceTemperature').slice(-1)[0]?.quality).toBe('BAD')
  })
})

describe('Simulation lifecycle', () => {
  it.each([
    ['M02', 'overload', 'blockedDischarge', 'sensor-p1', 'surfaceTemperature', 40],
    ['M01', 'overload', 'coolantPumpFailure', 'sensor-p1', 'surfaceTemperature', 40],
    ['M03', 'coolerFouling', 'fanFailure', 'sensor-p4', 'oilTemperature', 85],
  ] as const)('resets %s without clearing its history or temperatures', (id, fault, binary, sensor, metric, target) => {
    const simulation = createSimulation()
    simulation.setFault(id, fault, 100)
    simulation.setFault(id, binary, true)
    simulation.advance(90)
    const history = () => simulation.getHistory(id, `${id}:${sensor}`, metric)
    const original = history()
    const hot = numberReading(simulation, id, sensor, metric)
    const operatingHours = numberReading(simulation, id, 'controller', 'operatingHours')
    simulation.resetFaults(id)
    expect(simulation.getControls(id).every(({ value }) => value === 0 || value === false)).toBe(true)
    expect(history()).toEqual(original)
    expect(numberReading(simulation, id, sensor, metric)).toBe(hot)
    simulation.advance()
    const first = numberReading(simulation, id, sensor, metric)
    expect(first).toBeLessThan(hot)
    expect(first).toBeGreaterThan(target + 5)
    simulation.advance(100)
    const cooled = numberReading(simulation, id, sensor, metric)
    expect(cooled).toBeGreaterThan(target)
    expect(cooled).toBeLessThan(first)
    expect(history().slice(0, original.length)).toEqual(original)
    expect(numberReading(simulation, id, 'controller', 'operatingHours')).toBeGreaterThan(operatingHours)
  })

  it('runs all machines independently through a fault, stop, reset, restart and idle', () => {
    const baseline = createSimulation()
    const simulation = createSimulation()
    simulation.setFault('M02', 'motorBearingWear', 100)
    simulation.setOperatingMode('M02', 'stop')
    simulation.advance()
    expect(reading(simulation, 'M02', 'controller', 'operatingState').value).toBe('STOPPING')
    simulation.advance(3)
    expect(reading(simulation, 'M02', 'controller', 'operatingState').value).toBe('STOPPED')
    expect(numberReading(simulation, 'M02', 'controller', 'speed')).toBe(0)
    simulation.resetFaults('M02')
    simulation.advance()
    expect(reading(simulation, 'M02', 'controller', 'operatingState').value).toBe('STOPPED')
    simulation.setOperatingMode('M02', 'run')
    simulation.advance()
    expect(reading(simulation, 'M02', 'controller', 'operatingState').value).toBe('STARTING')
    simulation.advance(3)
    expect(reading(simulation, 'M02', 'controller', 'operatingState').value).toBe('RUNNING')
    expect(numberReading(simulation, 'M02', 'controller', 'starts')).toBe(1)
    simulation.setOperatingMode('M02', 'idle')
    simulation.advance(3)
    expect(reading(simulation, 'M02', 'controller', 'operatingState').value).toBe('IDLE')
    baseline.advance(12)
    for (const id of ['M01', 'M03'] as const) {
      expect(simulation.getLatest(id)).toEqual(baseline.getLatest(id))
      expect(simulation.getHistory(id, `${id}:sensor-p1`, 'surfaceTemperature'))
        .toEqual(baseline.getHistory(id, `${id}:sensor-p1`, 'surfaceTemperature'))
    }
  })

  it('duplicates a seeded run and retains the most recent samples in order', () => {
    const first = createSimulation({ seed: 533, historyCapacity: 3 })
    const second = createSimulation({ seed: 533, historyCapacity: 3 })
    const otherSeed = createSimulation({ seed: 534, historyCapacity: 3 })
    for (const simulation of [first, second, otherSeed]) {
      simulation.advance(2)
      simulation.setFault('M03', 'lubrication', 68)
      simulation.advance(4)
    }
    for (const id of machineIds) {
      const history = first.getHistory(id, `${id}:sensor-p1`, 'vibrationVelocityRmsX')
      expect(history).toEqual(second.getHistory(id, `${id}:sensor-p1`, 'vibrationVelocityRmsX'))
      expect(history).not.toEqual(otherSeed.getHistory(id, `${id}:sensor-p1`, 'vibrationVelocityRmsX'))
      expect(history.map(({ sourceTimestamp }) => sourceTimestamp)).toEqual([
        '1970-01-01T00:00:04.000Z', '1970-01-01T00:00:05.000Z', '1970-01-01T00:00:06.000Z',
      ])
    }
  })

  it('publishes the catalog channels as timestamped, normalized synthetic measurements', () => {
    const simulation = createSimulation()
    simulation.advance()
    for (const id of machineIds) {
      const samples = simulation.getLatest(id)
      const expected = telemetrySources.filter(({ machineId }) => machineId === id)
        .flatMap((source) => source.metrics.map((metricId) => ({
          schemaVersion: 1, simulated: true, machineId: id,
          sourceId: source.sourceId, sourceType: source.sourceType, componentId: source.componentId,
          metricId, unit: metricUnits[metricId], quality: 'GOOD',
          sourceTimestamp: '1970-01-01T00:00:01.000Z', receivedTimestamp: '1970-01-01T00:00:01.000Z',
        })))
      expect(samples).toMatchObject(expected)
      expect(samples.every(({ value }) => value !== null)).toBe(true)
    }
  })

  it('bounds slider inputs and clears all faults without changing delivered samples', () => {
    const simulation = createSimulation()
    simulation.setFault('M02', 'cavitation', 125)
    expect(simulation.getControls('M02').find(({ id }) => id === 'cavitation')?.value).toBe(100)
    simulation.setFault('M02', 'overload', -5)
    expect(simulation.getControls('M02').find(({ id }) => id === 'overload')?.value).toBe(0)
    expect(() => simulation.setFault('M02', 'fanFailure', true)).toThrow(TypeError)
    expect(() => simulation.setFault('M01', 'overload', NaN)).toThrow(TypeError)
    simulation.setFault('M01', 'coolantPumpFailure', true)
    simulation.setFault('M03', 'fanFailure', true)
    simulation.advance()
    const latest = machineIds.map((id) => simulation.getLatest(id))
    simulation.resetAllFaults()
    expect(machineIds.flatMap((id) => simulation.getControls(id)).every(({ value }) => value === 0 || value === false)).toBe(true)
    expect(machineIds.map((id) => simulation.getLatest(id))).toEqual(latest)
  })
})
