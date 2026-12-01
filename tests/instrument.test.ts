import { describe, expect, it } from 'vitest'
import { bandAt, needleAngle, scaleBands, type Threshold } from '../src/components/gauges/scale'
import { telemetryTrace } from '../src/components/diagnostics/trace'
import type { Measurement } from '../src/domain/telemetry'

describe('Gauge scale', () => {
  it('places both low and high alarm bands at the configured pressure boundaries', () => {
    const thresholds = [
      { direction: 'low', warning: 3.5, alarm: 2.5 },
      { direction: 'high', warning: 5, alarm: 6 },
    ] as const satisfies readonly Threshold[]
    expect(scaleBands([0, 10], thresholds)).toEqual([
      { start: 0, end: 2.5, band: 'ALARM' },
      { start: 2.5, end: 3.5, band: 'WARNING' },
      { start: 3.5, end: 5, band: 'NORMAL' },
      { start: 5, end: 6, band: 'WARNING' },
      { start: 6, end: 10, band: 'ALARM' },
    ])
    expect([2.5, 3.5, 4, 5, 6].map((value) => bandAt(value, thresholds))).toEqual([
      'ALARM', 'WARNING', 'NORMAL', 'WARNING', 'ALARM',
    ])
  })

  it('supports low-only and high-only scales and neutral RPM ranges', () => {
    expect(scaleBands([0, 160], [{ direction: 'low', warning: 96, alarm: 72 }]).map(({ band }) => band))
      .toEqual(['ALARM', 'WARNING', 'NORMAL'])
    expect(scaleBands([0, 20], [{ direction: 'high', warning: 4.5, alarm: 7.1 }]).map(({ band }) => band))
      .toEqual(['NORMAL', 'WARNING', 'ALARM'])
    expect(scaleBands([0, 12000], [])).toEqual([{ start: 0, end: 12000, band: 'INFO' }])
    expect(needleAngle(8000, [0, 12000])).toBe(45)
    expect(needleAngle(155, [0, 120])).toBe(135)
  })
})

function sample(second: number, value: number | null, quality: Measurement['quality'] = 'GOOD'): Measurement {
  const timestamp = new Date(second * 1000).toISOString()
  return {
    schemaVersion: 1, simulated: true, machineId: 'M02', sourceId: 'M02:sensor-p1', componentId: 'M02:motor',
    sourceType: 'CMTK', metricId: 'vibrationVelocityRmsX', unit: 'mm/s',
    sourceTimestamp: timestamp, receivedTimestamp: timestamp, quality, value,
  }
}

describe('Rolling telemetry trace', () => {
  it('breaks at invalid values and at omitted samples, and starts the next valid segment separately', () => {
    const chart = telemetryTrace([[
      sample(1, 1), sample(2, 2), sample(3, null, 'BAD'), sample(4, 4), sample(5, 5), sample(7, 7),
    ]], 7000)
    expect(chart).toMatchObject({ segments: 3, min: 1, max: 7, count: 5 })
    expect(chart?.path.match(/M/g)).toHaveLength(3)
    expect(chart?.path.match(/L/g)).toHaveLength(2)
    expect(chart?.markers.at(-1)).toMatchObject({ at: 7000, x: 296 })
  })

  it('uses the maximum valid RMS axis at each instant and excludes samples outside the 60 s window', () => {
    const chart = telemetryTrace([
      [sample(1, 900), sample(3, 10), sample(4, null, 'MISSING'), sample(5, 8), sample(64, 900)],
      [sample(3, 15), sample(4, 12), sample(5, 80, 'UNCERTAIN')],
    ], 63_000, [0, 20])
    expect(chart).toMatchObject({ segments: 1, min: 8, max: 15, count: 3 })
    expect(chart?.path).toMatch(/^M4,18/)
  })
})
