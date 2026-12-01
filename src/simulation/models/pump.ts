import { machineConfigurations } from '../../domain/machines'
import { clamp, runningTemperature, type ModelFrame, type ModelInput } from './model'

const baseline = machineConfigurations.M02.baseline.values
const shutoffPressureBar = 7

export function pumpModel({ speedRatio, severity, binary, fluctuation }: ModelInput): ModelFrame {
  const motorWear = severity('motorBearingWear')
  const pumpWear = severity('pumpBearingWear')
  const misalignment = severity('misalignment') ** 1.5
  const cavitation = severity('cavitation')
  const restriction = severity('dischargeRestriction')
  const overload = severity('overload')
  const blocked = binary('blockedDischarge')
  const headRatio = speedRatio ** 2
  const pressureBar = blocked
    ? shutoffPressureBar * headRatio
    : clamp(baseline.dischargePressureBar * headRatio
      + (2.5 * restriction - 1.6 * cavitation + 0.35 * cavitation * fluctuation) * headRatio, 0, shutoffPressureBar)
  const flow = blocked ? 0 : baseline.flowLitresPerMinute * speedRatio
    * (1 - 0.65 * restriction - 0.30 * cavitation + 0.03 * cavitation * fluctuation)
  const load = 1 + 0.48 * overload + 0.1 * motorWear + 0.08 * pumpWear + 0.07 * misalignment
    - 0.12 * restriction - (blocked ? 0.2 : 0)
  const powerKw = baseline.powerKw * speedRatio ** 3 * load
  const rpm = baseline.speedRpm * speedRatio

  return {
    vibration: [
      speedRatio * (baseline.motor.vibrationMmPerSecRms + 6.6 * motorWear ** 1.5 + 3 * misalignment + 0.4 * overload),
      speedRatio * (baseline.pump.vibrationMmPerSecRms + 6.5 * pumpWear ** 1.5 + 3.1 * misalignment
        + (6 + 0.5 * fluctuation) * cavitation ** 1.4),
    ],
    temperatureTargets: [
      runningTemperature(baseline.motor.temperatureC + 21 * motorWear + 5 * misalignment + 21 * overload, speedRatio),
      runningTemperature(baseline.pump.temperatureC + 22 * pumpWear + 6 * misalignment
        + 6 * cavitation + 4 * restriction + (blocked ? 7 : 0), speedRatio),
      runningTemperature(baseline.fluidTemperatureC + 3 * cavitation + 2 * restriction + (blocked ? 3 : 0), speedRatio),
    ],
    process: { dischargePressure: pressureBar, flow },
    controller: {
      speed: rpm,
      voltage: 400,
      current: baseline.currentA * speedRatio * load,
      frequency: 50 * speedRatio,
      torque: rpm > 0 ? 9550 * 0.85 * powerKw / rpm : 0,
    },
    powerKw,
  }
}
