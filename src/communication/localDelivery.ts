import type { Measurement } from '../domain/telemetry'

export type SyntheticSample = Omit<Measurement, 'receivedTimestamp' | 'simulated'>

/** In-memory delivery on the demo clock. CMTK and controller source identities are preserved. */
export function deliverLocalSample(sample: SyntheticSample, receivedTimestamp: string): Readonly<Measurement> {
  return Object.freeze({ ...sample, receivedTimestamp, simulated: true })
}
