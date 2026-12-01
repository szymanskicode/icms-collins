import { describe, expect, it } from 'vitest'
import { deviceDetails, documentationUrl } from '../src/components/info/deviceDetails'
import { compatibilityChecks } from '../src/components/info/compatibilityDetails'
import { deviceModels } from '../src/domain/deviceModels'
import { technicalReferences } from '../src/domain/references'

describe('Device-card provenance', () => {
  it('provides actionable confirmation text for every K3 model', () => {
    for (const model of Object.values(deviceModels).filter(({ compatibilityStatus }) => compatibilityStatus === 'K3')) {
      const checks = compatibilityChecks(model)
      expect(checks.length, model.id).toBeGreaterThan(0)
      for (const check of checks) {
        expect(check.trim().length, model.id).toBeGreaterThan(0)
        expect(check, model.id).not.toMatch(/\.md\b/)
      }
    }
    expect(compatibilityChecks(deviceModels.MQTT).join(' ')).toContain('TCP 8883')
    expect(compatibilityChecks(deviceModels.InfluxDB).join(' ')).toContain('512 GB')
  })
  it('resolves a port to its actual instance and preserves the catalogue and register statuses', () => {
    const details = deviceDetails({ instanceId: 'M02:sensor-p3' })
    expect(details?.model).toBe(deviceModels.BSP00PN)
    expect(details?.model.compatibilityStatus).toBe('K2')
    expect(details?.instance?.port).toMatchObject({ number: 3, masterId: 'M02:cmtk' })
    expect(details?.references).toContainEqual({
      id: 'REF-E02-02', ...technicalReferences['REF-E02-02'], productPage: true,
    })
    expect(details?.references.find(({ id }) => id === 'REF-E02-02')?.verificationStatus).toBe('verified')
  })

  it('uses the project document for a generic device and leaves an unused port without a card', () => {
    const details = deviceDetails({ instanceId: 'OT:server' })
    expect(details?.model.specifications[0]?.status).toBe('design-assumption')
    expect(details?.references).toEqual([])
    expect(deviceDetails({ instanceId: 'M01:sensor-p4' })).toBe(null)
  })

  it('provides local asset links for the catalogue documentation and reference registers', () => {
    for (const model of Object.values(deviceModels)) {
      expect(documentationUrl(model.documentation)).toBeTruthy()
      for (const specification of model.specifications) expect(documentationUrl(specification.documentation)).toBeTruthy()
    }
    expect(documentationUrl('docs/TECHNICAL_REFERENCES.md')).toBeTruthy()
    expect(documentationUrl('docs/PROJECT_ASSUMPTIONS.md')).toBeTruthy()
  })

  it('associates every catalogue product link with a labelled technical reference', () => {
    for (const model of Object.values(deviceModels)) {
      if (!model.productUrl) continue
      const details = deviceDetails({ modelId: model.id })
      expect(details?.references).toContainEqual(expect.objectContaining({
        url: model.productUrl, productPage: true,
      }))
    }
  })
})
