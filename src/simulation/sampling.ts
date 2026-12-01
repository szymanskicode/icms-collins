import { deliverLocalSample } from '../communication/localDelivery'
import { telemetrySources } from '../domain/deviceInstances'
import { demoInputRanges, metricUnits, type MachineId, type Measurement, type MetricId } from '../domain/telemetry'
import type { Channels, ModelFrame, Temperatures } from './models/model'
import { drawSeeded } from './random'

const sources = {
  M01: telemetrySources.filter(({ machineId }) => machineId === 'M01'),
  M02: telemetrySources.filter(({ machineId }) => machineId === 'M02'),
  M03: telemetrySources.filter(({ machineId }) => machineId === 'M03'),
}

const noiseAmplitude: Partial<Record<MetricId, number>> = {
  vibrationVelocityRmsX: 0.06, vibrationVelocityRmsY: 0.06, vibrationVelocityRmsZ: 0.06,
  surfaceTemperature: 0.08, coolantTemperature: 0.08, fluidTemperature: 0.08, oilTemperature: 0.12,
  dischargePressure: 0.05, outletPressure: 0.05, flow: 0.6, coolantFlow: 0.12, current: 0.12,
}

function isValid(metricId: MetricId, value: number): boolean {
  const [min, max] = demoInputRanges[metricId] ?? [0, Infinity]
  return Number.isFinite(value) && value >= min && value <= max
}

function surfaceChannels(vibration: number, surfaceTemperature: number): Channels {
  return {
    vibrationVelocityRmsX: vibration, vibrationVelocityRmsY: vibration * 0.75,
    vibrationVelocityRmsZ: vibration * 0.55, surfaceTemperature,
  }
}

export function sampleMachine(
  machineId: MachineId, frame: ModelFrame, temperatures: Temperatures, controller: Channels,
  timestamp: string, seed: number,
): { samples: readonly Readonly<Measurement>[]; nextSeed: number } {
  const [first, second, processTemperature] = temperatures
  const surfaces = [surfaceChannels(frame.vibration[0], first), surfaceChannels(frame.vibration[1], second)] as const
  const process: Channels = {
    ...frame.process, coolantTemperature: processTemperature, fluidTemperature: processTemperature,
    oilTemperature: processTemperature,
  }
  let nextSeed = seed
  const samples = sources[machineId].flatMap((source) => {
    const values = source.sourceType === 'CMTK'
      ? source.modelId === 'BCM0001' ? surfaces[source.port.number === 1 ? 0 : 1] : process
      : controller

    return source.metrics.map((metricId) => {
      const truth = values[metricId]
      const [afterDraw, noise] = drawSeeded(nextSeed)
      nextSeed = afterDraw
      const value = typeof truth === 'number'
        ? truth + noise * Math.min(noiseAmplitude[metricId] ?? 0, Math.abs(truth) / 2)
        : truth ?? null
      const valid = value !== null && (typeof value !== 'number'
        || (typeof truth === 'number' && isValid(metricId, truth) && isValid(metricId, value)))

      return deliverLocalSample({
        schemaVersion: 1, machineId, componentId: source.componentId, sourceId: source.sourceId,
        sourceType: source.sourceType, metricId, value: valid ? value : null, unit: metricUnits[metricId],
        sourceTimestamp: timestamp, quality: valid ? 'GOOD' : 'BAD',
      }, timestamp)
    })
  })
  return { samples: Object.freeze(samples), nextSeed }
}
