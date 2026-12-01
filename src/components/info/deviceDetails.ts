import { deviceInstances, type DeviceInstanceId } from '../../domain/deviceInstances'
import { deviceModels, type DeviceModel, type DeviceModelId } from '../../domain/deviceModels'
import { technicalReferences } from '../../domain/references'

export type DeviceIdentity = { instanceId: DeviceInstanceId; modelId?: never } | { modelId: DeviceModelId; instanceId?: never }

const docs = import.meta.glob<string>([
  '../../../docs/HARDWARE_ARCHITECTURE.md', '../../../docs/NETWORK_ARCHITECTURE.md',
  '../../../docs/DATA_ARCHITECTURE.md', '../../../docs/MACHINE_MODELS.md',
  '../../../docs/PROJECT_ASSUMPTIONS.md', '../../../docs/TECHNICAL_REFERENCES.md',
], { query: '?url&no-inline', import: 'default', eager: true })

export function documentationUrl(path: string) {
  return docs[`../../../${path}`]
}

export const deviceCategoryLabels: Record<DeviceModel['category'], string> = {
  'io-link-master': 'Master IO-Link', 'io-link-sensor': 'Czujnik IO-Link', 'power-supply': 'Zasilacz',
  switch: 'Przełącznik', nat: 'Urządzenie NAT', cable: 'Przewód', controller: 'Sterownik',
  drive: 'Napęd', computer: 'Komputer', machine: 'Maszyna referencyjna', component: 'Podzespół',
  protocol: 'Protokół', software: 'Oprogramowanie',
}

export function resolveDeviceInstance(identity: DeviceIdentity) {
  return identity.instanceId ? deviceInstances.find(({ id }) => id === identity.instanceId) : undefined
}

export function deviceDetails(identity: DeviceIdentity) {
  const instance = resolveDeviceInstance(identity)
  const modelId = instance?.modelId ?? identity.modelId
  if (!modelId) return null
  const model = deviceModels[modelId]
  const referenceIds = new Set([...model.referenceIds, ...model.specifications.flatMap((spec) => spec.referenceIds)])
  return {
    instance, model,
    references: [...referenceIds].map((id) => ({
      id, ...technicalReferences[id], productPage: technicalReferences[id].url === model.productUrl,
    })),
  }
}

export type DeviceDetails = NonNullable<ReturnType<typeof deviceDetails>>
