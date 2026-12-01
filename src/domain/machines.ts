import type { AssumptionId } from './assumptions'
import type { MachineId, MetricId } from './telemetry'

export const machineNames = {
  M01: 'Obrabiarka CNC',
  M02: 'Pompa odśrodkowa',
  M03: 'Sprężarka śrubowa',
} as const satisfies Record<MachineId, string>

type SurfaceBaseline = { vibrationMmPerSecRms: number; temperatureC: number }

type Baselines = {
  M01: {
    spindleRatedPowerKw: number
    maxSpindleSpeedRpm: number
    spindleSpeedRpm: number
    loadPercent: number
    frontSpindle: SurfaceBaseline
    rearSpindle: SurfaceBaseline
    coolantFlowLitresPerMinute: number
    coolantTemperatureC: number
  }
  M02: {
    ratedPowerKw: number
    speedRpm: number
    dischargePressureBar: number
    flowLitresPerMinute: number
    fluidTemperatureC: number
    motor: SurfaceBaseline
    pump: SurfaceBaseline
    currentA: number
    powerKw: number
  }
  M03: {
    ratedPowerKw: number
    speedRpm: number
    outletPressureBar: number
    oilTemperatureC: number
    motor: SurfaceBaseline
    screwModule: SurfaceBaseline
    loadedCurrentA: number
    loadedDutyPercent: number
  }
}

type FaultDefinition = {
  id: string
  label: string
  kind: 'severity' | 'binary'
}

type MachineConfiguration<Id extends MachineId> = {
  id: Id
  name: string
  assumptionIds: readonly AssumptionId[]
  baseline: { origin: 'synthetic'; values: Baselines[Id] }
  faults: readonly FaultDefinition[]
  controllerMetrics: readonly MetricId[]
}

export const machineConfigurations = {
  M01: {
    id: 'M01',
    name: machineNames.M01,
    assumptionIds: ['A004', 'A010', 'A027', 'A028'],
    baseline: {
      origin: 'synthetic',
      values: {
        spindleRatedPowerKw: 15, maxSpindleSpeedRpm: 12000, spindleSpeedRpm: 8000, loadPercent: 60,
        frontSpindle: { vibrationMmPerSecRms: 1.2, temperatureC: 40 },
        rearSpindle: { vibrationMmPerSecRms: 1, temperatureC: 38 },
        coolantFlowLitresPerMinute: 12, coolantTemperatureC: 25,
      },
    },
    faults: [
      { id: 'frontBearingWear', label: 'Zużycie przedniego łożyska', kind: 'severity' },
      { id: 'rearBearingWear', label: 'Zużycie tylnego łożyska', kind: 'severity' },
      { id: 'imbalance', label: 'Niewyważenie', kind: 'severity' },
      { id: 'overload', label: 'Przeciążenie', kind: 'severity' },
      { id: 'coolantRestriction', label: 'Ograniczenie przepływu chłodziwa', kind: 'severity' },
      { id: 'coolantPumpFailure', label: 'Awaria pompy chłodziwa', kind: 'binary' },
    ],
    controllerMetrics: ['speed', 'current', 'load', 'power', 'torque', 'operatingHours', 'cycles', 'operatingState', 'alarms'],
  },
  M02: {
    id: 'M02',
    name: machineNames.M02,
    assumptionIds: ['A005', 'A009', 'A027', 'A028'],
    baseline: {
      origin: 'synthetic',
      values: {
        ratedPowerKw: 5.5, speedRpm: 1450, dischargePressureBar: 4, flowLitresPerMinute: 120, fluidTemperatureC: 25,
        motor: { vibrationMmPerSecRms: 1.3, temperatureC: 40 },
        pump: { vibrationMmPerSecRms: 1.5, temperatureC: 35 },
        currentA: 9.2, powerKw: 4.4,
      },
    },
    faults: [
      { id: 'motorBearingWear', label: 'Zużycie łożyska silnika', kind: 'severity' },
      { id: 'pumpBearingWear', label: 'Zużycie łożyska pompy', kind: 'severity' },
      { id: 'misalignment', label: 'Niewspółosiowość', kind: 'severity' },
      { id: 'cavitation', label: 'Kawitacja', kind: 'severity' },
      { id: 'dischargeRestriction', label: 'Ograniczenie tłoczenia', kind: 'severity' },
      { id: 'overload', label: 'Przeciążenie', kind: 'severity' },
      { id: 'blockedDischarge', label: 'Zablokowany wylot', kind: 'binary' },
    ],
    controllerMetrics: ['current', 'voltage', 'power', 'energy', 'speed', 'torque', 'frequency', 'operatingHours', 'starts', 'operatingState', 'alarms'],
  },
  M03: {
    id: 'M03',
    name: machineNames.M03,
    assumptionIds: ['A006', 'A009', 'A027', 'A028'],
    baseline: {
      origin: 'synthetic',
      values: {
        ratedPowerKw: 22, speedRpm: 1500, outletPressureBar: 8, oilTemperatureC: 85,
        motor: { vibrationMmPerSecRms: 1.4, temperatureC: 45 },
        screwModule: { vibrationMmPerSecRms: 1.7, temperatureC: 50 },
        loadedCurrentA: 38, loadedDutyPercent: 65,
      },
    },
    faults: [
      { id: 'motorBearingWear', label: 'Zużycie łożyska silnika', kind: 'severity' },
      { id: 'screwWear', label: 'Zużycie modułu śrubowego', kind: 'severity' },
      { id: 'coolerFouling', label: 'Zabrudzenie chłodnicy', kind: 'severity' },
      { id: 'lubrication', label: 'Pogorszenie smarowania', kind: 'severity' },
      { id: 'pneumaticLeak', label: 'Nieszczelność pneumatyczna', kind: 'severity' },
      { id: 'overload', label: 'Przeciążenie', kind: 'severity' },
      { id: 'fanFailure', label: 'Awaria wentylatora', kind: 'binary' },
    ],
    controllerMetrics: ['current', 'power', 'energy', 'speed', 'operatingHours', 'loadedHours', 'unloadedHours', 'starts', 'fanState', 'operatingState', 'alarms'],
  },
} as const satisfies { [Id in MachineId]: MachineConfiguration<Id> }
