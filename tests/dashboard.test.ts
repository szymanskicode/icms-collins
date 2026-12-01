import { describe, expect, it } from 'vitest'
import { dashboardReducer, initialDashboard } from '../src/store/dashboard'

describe('Dashboard navigation', () => {
  it('starts with the M02 view selected and no mode toggles in presentation state', () => {
    expect(initialDashboard).toEqual({ machineId: 'M02' })
  })

  it('changes the selected machine without storing transient modal state', () => {
    expect(dashboardReducer(initialDashboard, { type: 'select', machineId: 'M03' })).toEqual({ machineId: 'M03' })
  })
})
