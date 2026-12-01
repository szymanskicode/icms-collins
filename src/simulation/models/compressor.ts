import { machineConfigurations } from '../../domain/machines'
import { runningTemperature, type ModelFrame, type ModelInput } from './model'

const baseline = machineConfigurations.M03.baseline.values

export function compressorModel({ speedRatio, idle, severity, binary }: ModelInput): ModelFrame {
  const motorWear = severity('motorBearingWear')
  const screwWear = severity('screwWear')
  const fouling = severity('coolerFouling')
  const lubrication = severity('lubrication')
  const leak = severity('pneumaticLeak')
  const overload = severity('overload')
  const fanFailed = binary('fanFailure')
  const demand = baseline.loadedDutyPercent + 55 * leak
  const duty = idle ? 0 : Math.min(100, demand) / 100
  const coolingLoss = 18 * fouling + (fanFailed ? 25 : 0)
  const load = 1 + 0.35 * overload + 0.12 * screwWear + 0.08 * motorWear + 0.08 * lubrication
  const powerKw = (6 + 12 * duty) * load * speedRatio

  return {
    vibration: [
      speedRatio * (baseline.motor.vibrationMmPerSecRms + 6.7 * motorWear ** 1.5 + 0.4 * overload),
      speedRatio * (baseline.screwModule.vibrationMmPerSecRms + 6.1 * screwWear ** 1.5
        + 2.4 * lubrication + 0.5 * overload),
    ],
    temperatureTargets: [
      runningTemperature(baseline.motor.temperatureC + 22 * motorWear + 18 * overload + 0.3 * coolingLoss, speedRatio),
      runningTemperature(baseline.screwModule.temperatureC + 19 * screwWear + 10 * lubrication + 0.4 * coolingLoss, speedRatio),
      runningTemperature(baseline.oilTemperatureC + coolingLoss + 21 * lubrication + 8 * overload
        + 5 * (duty - baseline.loadedDutyPercent / 100), speedRatio),
    ],
    process: { outletPressure: (baseline.outletPressureBar - Math.max(0, demand - 100) * 0.09) * speedRatio },
    controller: { speed: baseline.speedRpm * speedRatio, current: baseline.loadedCurrentA * load * speedRatio, fanState: speedRatio > 0 && !fanFailed },
    powerKw,
    loadedDuty: duty,
  }
}
