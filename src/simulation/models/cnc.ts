import { machineConfigurations } from '../../domain/machines'
import { clamp, runningTemperature, type ModelFrame, type ModelInput } from './model'

const baseline = machineConfigurations.M01.baseline.values

export function cncModel({ speedRatio, severity, binary }: ModelInput): ModelFrame {
  const frontWear = severity('frontBearingWear')
  const rearWear = severity('rearBearingWear')
  const imbalance = severity('imbalance') * speedRatio ** 2
  const overload = severity('overload')
  const restriction = severity('coolantRestriction')
  const coolantFailed = binary('coolantPumpFailure')
  const speed = baseline.spindleSpeedRpm * speedRatio
  const load = clamp(baseline.loadPercent + 55 * overload + 5 * (frontWear + rearWear), 0, 130) * speedRatio
  const shaftPowerKw = baseline.spindleRatedPowerKw * load / 100
  const powerKw = shaftPowerKw / 0.88

  return {
    vibration: [
      speedRatio * (baseline.frontSpindle.vibrationMmPerSecRms + 6 * frontWear ** 1.6
        + 1.2 * rearWear ** 1.6 + 0.5 * overload) + 3.5 * imbalance,
      speedRatio * (baseline.rearSpindle.vibrationMmPerSecRms + 6 * rearWear ** 1.6
        + 1.2 * frontWear ** 1.6 + 0.4 * overload) + 3 * imbalance,
    ],
    temperatureTargets: [
      runningTemperature(baseline.frontSpindle.temperatureC + 24 * frontWear + 5 * rearWear + 18 * overload, speedRatio),
      runningTemperature(baseline.rearSpindle.temperatureC + 24 * rearWear + 5 * frontWear + 16 * overload, speedRatio),
      runningTemperature(baseline.coolantTemperatureC + 8 * restriction + 3 * overload, speedRatio),
    ],
    process: { coolantFlow: coolantFailed ? 0 : baseline.coolantFlowLitresPerMinute * speedRatio * (1 - 0.8 * restriction) },
    controller: {
      speed, load,
      current: powerKw * 1000 / (Math.sqrt(3) * 400 * 0.85),
      torque: speed > 0 ? 9550 * shaftPowerKw / speed : 0,
    },
    powerKw,
  }
}
