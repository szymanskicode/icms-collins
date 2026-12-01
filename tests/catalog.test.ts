import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { deviceInstances, ioLinkSensors, telemetrySources } from '../src/domain/deviceInstances'
import { deviceModels } from '../src/domain/deviceModels'
import { machineConfigurations } from '../src/domain/machines'
import { technicalReferences } from '../src/domain/references'
import compatibilityAudit from '../src/domain/compatibilityAudit.json'

describe('Reference inventory', () => {
  it('contains exactly 11 IO-Link sensors and one BCC03RM per sensor', () => {
    const sensors = deviceInstances.filter(({ modelId }) => deviceModels[modelId].category === 'io-link-sensor')
    const cables = deviceInstances.filter(({ modelId }) => modelId === 'BCC03RM')
    expect(sensors).toHaveLength(11)
    expect(sensors).toEqual(ioLinkSensors)
    expect(cables).toHaveLength(11)
    for (const { id, port } of ioLinkSensors) {
      expect(cables.filter(({ connectedComponentIds }) => connectedComponentIds.includes(id)))
        .toEqual([expect.objectContaining({ connectedComponentIds: [port.masterId, id] })])
    }
  })

  it('uses globally unique IDs for device instances and valid links between instances', () => {
    const ids = new Set(deviceInstances.map(({ id }) => id))
    expect(ids.size).toBe(deviceInstances.length)
    for (const instance of deviceInstances) {
      expect(deviceModels[instance.modelId].id).toBe(instance.modelId)
      for (const peer of instance.connectedComponentIds) {
        expect(ids.has(peer), `${instance.id} → ${peer}`).toBe(true)
      }
    }
  })

  it.each([
    ['M01', [[1, 'BCM0001'], [2, 'BCM0001'], [3, 'SM6000']]],
    ['M02', [[1, 'BCM0001'], [2, 'BCM0001'], [3, 'BSP00PN'], [4, 'SM9000']]],
    ['M03', [[1, 'BCM0001'], [2, 'BCM0001'], [3, 'BSP00PP'], [4, 'TA2447']]],
  ] as const)('uses the specified IO-Link assignments without duplicate ports in %s', (machineId, assignments) => {
    const sensors = ioLinkSensors.filter((sensor) => sensor.machineId === machineId)
    expect(new Set(sensors.map(({ port }) => port.number)).size).toBe(sensors.length)
    expect(sensors.map(({ port, modelId }) => [port.number, modelId])).toEqual(assignments)
    for (const { port } of sensors) {
      expect(deviceInstances.find(({ id }) => id === port.masterId)).toMatchObject({ machineId, modelId: 'BAV002N' })
    }
  })

  it('preserves the infrastructure quantities in the reference BOM', () => {
    const counts = {
      BAV002N: 3, BAE0111: 3, 'HDR-60-24': 4,
      'EDS-405A': 3, 'EDS-408A': 1, 'NAT-102': 3, 'Ethernet Cat5e/6': 15,
    }
    for (const [model, count] of Object.entries(counts)) {
      expect(deviceInstances.filter(({ modelId }) => modelId === model), model).toHaveLength(count)
    }
  })

  it('keeps reference machine baselines synthetic and separates controller and optional drive channels', () => {
    for (const machine of Object.values(machineConfigurations)) {
      expect(machine.baseline.origin).toBe('synthetic')
      expect(machine.assumptionIds).toContain('A028')
      const sources = telemetrySources.filter(({ machineId }) => machineId === machine.id)
      const controller = sources.find(({ sourceType }) => sourceType === 'CNC' || sourceType === 'PLC')
      expect(controller).toMatchObject({
        sourceType: machine.id === 'M01' ? 'CNC' : 'PLC',
        metrics: machine.controllerMetrics,
      })
      const drives = sources.filter(({ sourceType }) => sourceType === 'DRIVE')
      expect(drives).toEqual(machine.id === 'M01' ? [] : [expect.objectContaining({ installation: 'optional', metrics: [] })])
    }
    expect(new Set(telemetrySources.map(({ sourceId }) => sourceId)).size).toBe(telemetrySources.length)
  })
})

describe('Evidence register', () => {
  it('keeps reference IDs, links and audited source statuses in sync with the register', () => {
    const document = readFileSync(new URL('../docs/TECHNICAL_REFERENCES.md', import.meta.url), 'utf8')
    const rows = [...document.matchAll(/^\| (REF-E\d{2}-\d{2}) \| (https:\/\/[^ ]+) \| (.+) \|\r?$/gm)]
    expect(rows.length).toBeGreaterThan(0)
    const auditSummary = document.split('\n').find((line) => line.startsWith('1 grudnia 2026 r. sprawdzono')) ?? ''
    expect(technicalReferences).toEqual(Object.fromEntries(
      rows.map(([, id, url, intendedEvidence]) => [
        id, { url, intendedEvidence, verificationStatus: auditSummary.includes(id!) ? 'verified' : 'unverified',
          verifiedOn: auditSummary.includes(id!) ? '2026-12-01' : null },
      ]),
    ))
  })

  it('keeps undocumented hardware compatibility conditional or unknown', () => {
    for (const model of Object.values(deviceModels)) {
      const finding = Object.entries(compatibilityAudit).find(([id]) => id === model.id)?.[1]
      if (finding) expect(model.compatibilityStatus).toBe(finding.status)
      else expect(['K0', 'K3'], model.id).toContain(model.compatibilityStatus)
      for (const id of model.referenceIds) {
        expect(technicalReferences[id], model.id).toBeDefined()
      }
    }
  })
})
