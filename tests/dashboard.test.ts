import { describe, expect, it } from 'vitest'
import { dashboardReducer, initialDashboard } from '../src/store/dashboard'

describe('Dashboard navigation', () => {
  it('starts with both optional modes off', () => {
    expect(initialDashboard).toMatchObject({ network: false, information: false })
  })

  it('toggles both modes independently in every combination', () => {
    const network = dashboardReducer(initialDashboard, { type: 'toggle', mode: 'network' })
    expect(network).toMatchObject({ network: true, information: false })

    const both = dashboardReducer(network, { type: 'toggle', mode: 'information' })
    expect(both).toMatchObject({ network: true, information: true })

    const information = dashboardReducer(both, { type: 'toggle', mode: 'network' })
    expect(information).toMatchObject({ network: false, information: true })

    expect(dashboardReducer(information, { type: 'toggle', mode: 'information' })).toEqual(initialDashboard)
  })

  it('preserves active modes when the machine selection changes', () => {
    const state = { ...initialDashboard, network: true, information: true }
    expect(dashboardReducer(state, { type: 'select', machineId: 'M03' })).toEqual({
      machineId: 'M03',
      network: true,
      information: true,
    })
  })
})
