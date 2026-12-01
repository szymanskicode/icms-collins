import { describe, expect, it } from 'vitest'
import { createNetworkTransport } from '../src/communication/networkTransport'
import { cellFaultLabels, serviceCheck, type CellFault } from '../src/communication/networkState'
import { createDiagnosticEngine } from '../src/diagnostics/engine'
import { networkCells } from '../src/domain/network'
import type { MachineId, MetricId } from '../src/domain/telemetry'
import { createSimulation, simulationTickMs } from '../src/simulation/engine'

function fixture() {
  const simulation = createSimulation()
  const transport = createNetworkTransport(0)
  const diagnostics = createDiagnosticEngine()
  let now = 0
  let results = diagnostics.evaluate(now)
  return {
    simulation, transport,
    step(count = 1) {
      for (let index = 0; index < count; index++) {
        now += simulationTickMs
        simulation.advance()
        const emitted = networkCells.flatMap((id) => simulation.getLatest(id))
        results = diagnostics.evaluate(now, transport.advance(now, emitted))
      }
      return results
    },
    channel(machine: MachineId, localSource: string, metric: MetricId) {
      return results[machine].data.channels.find(({ sourceId, metricId }) => sourceId === `${machine}:${localSource}` && metricId === metric)
    },
  }
}

describe('Local network delivery', () => {
  it('starts off and only drops the disconnected IO-Link port once enabled', () => {
    const { transport, step, channel } = fixture()
    expect(transport.snapshot().state.enabled).toBe(false)
    transport.change({ kind: 'sensor', machineId: 'M02', port: 1, active: true })
    step()
    const old = transport.snapshot().mqtt.M02[1]?.[0]
    expect(old?.samples).toHaveLength(4)
    transport.setEnabled(true)
    transport.change({ kind: 'sensor', machineId: 'M02', port: 1, active: true })
    step(3)
    expect(channel('M02', 'sensor-p1', 'vibrationVelocityRmsX')).toMatchObject({ quality: 'STALE', current: null })
    expect(channel('M02', 'sensor-p2', 'vibrationVelocityRmsX')?.quality).toBe('GOOD')
    expect(channel('M02', 'controller', 'current')?.quality).toBe('GOOD')
    expect(transport.snapshot().mqtt.M02[1]?.[0]).toBe(old)
    expect(transport.snapshot().mqtt.M02[2]?.[0]?.receivedTimestamp).not.toBe(old?.receivedTimestamp)
    step(7)
    expect(channel('M02', 'sensor-p1', 'vibrationVelocityRmsX')).toMatchObject({ quality: 'MISSING', current: null, lastGood: expect.anything() })
    transport.change({ kind: 'sensor', machineId: 'M02', port: 1, active: false })
    step()
    expect(channel('M02', 'sensor-p1', 'vibrationVelocityRmsX')?.quality).toBe('GOOD')
    expect(transport.getHistory('M02', 'M02:sensor-p1', 'vibrationVelocityRmsX').map(({ receivedTimestamp }) => receivedTimestamp))
      .toEqual([new Date(1000).toISOString(), new Date(12_000).toISOString()])
    expect(transport.snapshot().mqtt.M01[4]).toBeUndefined()
    expect(transport.snapshot().mqtt.M02[1]?.[0]).toMatchObject({ brokerId: 'M02:cmtk', port: 1, topic: 'cmtk/cmtkv1/port1/pd' })
    expect(transport.snapshot().mqtt.M01[1]?.[0]).toMatchObject({ brokerId: 'M01:cmtk', port: 1, topic: 'cmtk/cmtkv1/port1/pd' })
  })

  it('preserves the independent PLC alarm when the M02 broker path fails', () => {
    const { simulation, transport, step, channel } = fixture()
    transport.setEnabled(true)
    simulation.setFault('M02', 'motorBearingWear', 100)
    simulation.setFault('M02', 'overload', 100)
    expect(step(4).M02.alarms).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'vibration1:high:ALARM', verified: true }),
      expect.objectContaining({ id: 'current:high:ALARM', verified: true }),
    ]))
    transport.change({ kind: 'fault', machineId: 'M02', fault: 'mqttSession', active: true })
    const stale = step(3).M02
    expect(stale).toMatchObject({ severity: 'ALARM', operatingState: 'RUNNING', healthIndex: null })
    expect(stale.alarms).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'vibration1:high:ALARM', verified: false }),
      expect.objectContaining({ id: 'current:high:ALARM', verified: true }),
    ]))
    expect(channel('M02', 'controller', 'current')?.quality).toBe('GOOD')
    expect(channel('M01', 'sensor-p1', 'vibrationVelocityRmsX')?.quality).toBe('GOOD')
    const state = transport.snapshot().state
    expect(serviceCheck(state, 'M02', 'ping-wan').status).toBe('ready')
    expect(serviceCheck(state, 'M02', 'tcp-mqtt').status).toBe('ready')
    expect(serviceCheck(state, 'M02', 'mqtt').status).toBe('blocked')
    expect(serviceCheck(state, 'M02', 'opc').status).toBe('ready')
    transport.setEnabled(false)
    expect(step().M02.alarms).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'vibration1:high:ALARM', verified: true }),
      expect.objectContaining({ id: 'current:high:ALARM', verified: true }),
    ]))
    expect(simulation.getControls('M02').find(({ id }) => id === 'motorBearingWear')?.value).toBe(100)
    transport.setEnabled(true)
    expect(transport.snapshot().state.cells.M02.faults).toEqual([])
  })

  it('scopes NAT to one cell and core switch to every cell, leaving the direct LAN1 service path', () => {
    const { transport, step, channel } = fixture()
    transport.setEnabled(true)
    step()
    transport.change({ kind: 'fault', machineId: 'M03', fault: 'nat', active: true })
    step(10)
    expect(channel('M03', 'sensor-p3', 'outletPressure')?.quality).toBe('MISSING')
    expect(channel('M03', 'controller', 'operatingState')?.quality).toBe('MISSING')
    expect(channel('M01', 'controller', 'speed')?.quality).toBe('GOOD')
    expect(channel('M02', 'sensor-p3', 'dischargePressure')?.quality).toBe('GOOD')
    expect(serviceCheck(transport.snapshot().state, 'M03', 'ping-lan1').status).toBe('ready')
    transport.change({ kind: 'repair-cell', machineId: 'M03' })
    expect(step().M03.operatingState).toBe('RUNNING')
    transport.change({ kind: 'core', active: true })
    step(3)
    for (const id of networkCells) {
      expect(channel(id, 'controller', 'speed')?.quality).toBe('STALE')
      expect(channel(id, 'sensor-p1', 'vibrationVelocityRmsX')?.quality).toBe('STALE')
    }
    const unavailable = step(7)
    for (const id of networkCells) {
      expect(unavailable[id]).toMatchObject({ severity: 'UNKNOWN', operatingState: 'UNKNOWN' })
      expect(channel(id, 'controller', 'speed')?.quality).toBe('MISSING')
    }
    transport.change({ kind: 'repair-cell', machineId: 'M03' })
    expect(step().M03.operatingState).toBe('UNKNOWN')
    transport.change({ kind: 'repair-all' })
    const restored = step()
    for (const id of networkCells) expect(restored[id].operatingState).toBe('RUNNING')
  })

  it('stamps arrival time for delayed packets, drops every fifth batch and clears pending data on disable', () => {
    const { transport, step } = fixture()
    transport.setEnabled(true)
    transport.change({ kind: 'fault', machineId: 'M02', fault: 'degradedLink', active: true })
    step(2)
    expect(transport.snapshot().mqtt.M02[1]).toBeUndefined()
    step()
    expect(transport.snapshot().mqtt.M02[1]?.[0]).toMatchObject({
      sourceTimestamp: new Date(1000).toISOString(), receivedTimestamp: new Date(3000).toISOString(),
    })
    step(4)
    expect(transport.snapshot().mqtt.M02[1]?.[0]?.sourceTimestamp).toBe(new Date(4000).toISOString())
    transport.setEnabled(false)
    step()
    expect(transport.snapshot().mqtt.M02[1]?.[0]).toMatchObject({
      sourceTimestamp: new Date(8000).toISOString(), receivedTimestamp: new Date(8000).toISOString(),
    })
    expect(transport.snapshot().mqtt.M02[1]).toHaveLength(5)
  })
})

const isolationCases = [
  [['bavPower', 'lan2Cable', 'wrongAddress', 'wrongMask', 'wrongGateway', 'mqttPat', 'mqttTcp', 'mqttSession'], 'blocked', 'ready'],
  [['opcPat', 'opcTcp', 'opcUnavailable'], 'ready', 'blocked'],
  [['localSwitch', 'nat', 'wanUplink'], 'blocked', 'blocked'],
  [['ipConflict'], 'impaired', 'ready'],
  [['degradedLink'], 'impaired', 'impaired'],
] as const satisfies readonly [readonly CellFault[], string, string][]

describe('Fault scope', () => {
  it('classifies every supported cell fault on its corresponding protocol paths', () => {
    expect(isolationCases.flatMap(([faults]) => [...faults]).sort()).toEqual(Object.keys(cellFaultLabels).sort())
    for (const [faults, mqtt, opc] of isolationCases) {
      for (const fault of faults) {
        const { transport } = fixture()
        transport.setEnabled(true)
        transport.change({ kind: 'fault', machineId: 'M01', fault, active: true })
        expect(transport.snapshot().paths.M01).toMatchObject({ mqtt: { status: mqtt }, opc: { status: opc } })
        expect(transport.snapshot().paths.M02).toMatchObject({ mqtt: { status: 'ready' }, opc: { status: 'ready' } })
      }
    }
  })

  it.each([[1, 'blocked', 'ready'], [2, 'ready', 'blocked'], [4, 'blocked', 'blocked']] as const)(
    'isolates the configured switch port %s', (port, mqtt, opc) => {
      const { transport } = fixture()
      transport.setEnabled(true)
      transport.change({ kind: 'switch-port', machineId: 'M02', port, active: true })
      expect(transport.snapshot().paths.M02).toMatchObject({ mqtt: { status: mqtt }, opc: { status: opc } })
    },
  )
})
