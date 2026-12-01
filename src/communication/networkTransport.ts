import type { DeviceInstanceId, IoLinkPort, TelemetryInstance } from '../domain/deviceInstances'
import { demoMqttTopic, networkSources } from '../domain/network'
import type { MachineId, Measurement, MetricId } from '../domain/telemetry'
import { deliverLocalSample } from './localDelivery'
import { changeNetwork, healthyNetwork, networkPaths, type CellPaths, type NetworkChange, type NetworkState } from './networkState'

type Samples = readonly Readonly<Measurement>[]
export type ChannelHistory = Samples
const delayMs = 2000
const historyLimit = 300
const mqttLimit = 12

export interface MqttDelivery {
  readonly brokerId: DeviceInstanceId
  readonly port: IoLinkPort
  readonly topic: string
  readonly sourceTimestamp: string | null
  readonly receivedTimestamp: string
  readonly samples: Samples
}

type PortHistory = Partial<Record<IoLinkPort, readonly MqttDelivery[]>>
type MqttHistory = Readonly<Record<MachineId, PortHistory>>

export interface NetworkSnapshot {
  readonly state: NetworkState
  readonly paths: Readonly<Record<MachineId, CellPaths>>
  readonly mqtt: MqttHistory
  readonly assessedAt: number
}

interface Packet {
  source: TelemetryInstance
  samples: Samples
  dueAt: number
}

function isReachable(source: TelemetryInstance, state: NetworkState, paths: NetworkSnapshot['paths'], tick: number) {
  const { machineId, port } = source
  const cell = state.cells[machineId]
  if (!port) return paths[machineId].opc.status !== 'blocked'
  return paths[machineId].mqtt.status !== 'blocked' && !cell.sensors.includes(port.number)
    && (!cell.faults.includes('ipConflict') || tick % 2 !== 0)
}

export function createNetworkTransport(startTimeMs: number) {
  let state = healthyNetwork()
  let paths = networkPaths(state)
  let assessedAt = startTimeMs
  let tick = 0
  let pending: Packet[] = []
  let mqtt: MqttHistory = { M01: {}, M02: {}, M03: {} }
  const history = new Map<string, Readonly<Measurement>[]>()

  function snapshot(): NetworkSnapshot {
    return { state, paths, mqtt, assessedAt }
  }

  function updateState(next: NetworkState) {
    const previous = state
    state = next
    paths = networkPaths(state)
    pending = pending.filter(({ source }) => state.cells[source.machineId].faults.includes('degradedLink')
      && previous.enabled === state.enabled && isReachable(source, state, paths, tick))
  }

  function record(packet: Packet, receivedTimestamp: string): Samples {
    const samples = packet.samples.map((sample) => deliverLocalSample(sample, receivedTimestamp))
    for (const sample of samples) {
      const key = `${sample.sourceId}/${sample.metricId}`
      const points = history.get(key) ?? []
      points.push(sample)
      if (points.length > historyLimit) points.shift()
      history.set(key, points)
    }

    const { machineId, port } = packet.source
    if (port) {
      const receipt: MqttDelivery = {
        brokerId: port.masterId, port: port.number, topic: demoMqttTopic(port.number),
        sourceTimestamp: samples[0]?.sourceTimestamp ?? null, receivedTimestamp, samples,
      }
      const ports = mqtt[machineId]
      mqtt = { ...mqtt, [machineId]: { ...ports, [port.number]: [receipt, ...(ports[port.number] ?? [])].slice(0, mqttLimit) } }
    }
    return samples
  }

  return {
    snapshot,
    setEnabled(enabled: boolean) {
      if (state.enabled !== enabled) updateState(healthyNetwork(enabled))
    },
    change(change: NetworkChange) {
      updateState(changeNetwork(state, change))
    },
    advance(now: number, emitted: Samples): Samples {
      assessedAt = now
      tick++
      const bySource = new Map<string, { source: TelemetryInstance; samples: Readonly<Measurement>[] }>()
      for (const sample of emitted) {
        const source = networkSources.get(sample.sourceId)
        if (!source || sample.machineId !== source.machineId || sample.sourceType !== source.sourceType || !sample.simulated) continue
        let batch = bySource.get(sample.sourceId)
        if (!batch) {
          batch = { source, samples: [] }
          bySource.set(sample.sourceId, batch)
        }
        batch.samples.push(sample)
      }
      for (const batch of bySource.values()) {
        const degraded = state.cells[batch.source.machineId].faults.includes('degradedLink')
        if (!isReachable(batch.source, state, paths, tick) || (degraded && tick % 5 === 0)) continue
        pending.push({ ...batch, dueAt: now + (degraded ? delayMs : 0) })
      }

      const receivedTimestamp = new Date(now).toISOString()
      const future: Packet[] = []
      const delivered: Readonly<Measurement>[] = []
      for (const packet of pending) {
        if (!isReachable(packet.source, state, paths, tick)) continue
        if (packet.dueAt > now) future.push(packet)
        else delivered.push(...record(packet, receivedTimestamp))
      }
      pending = future
      return delivered
    },
    getHistory(machineId: MachineId, sourceId: string, metricId: MetricId): ChannelHistory {
      return networkSources.get(sourceId)?.machineId === machineId ? (history.get(`${sourceId}/${metricId}`) ?? []).slice() : []
    },
  }
}
