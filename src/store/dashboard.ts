import { machineNames } from '../domain/machines'

export const machines = [
  { id: 'M01', name: machineNames.M01 },
  { id: 'M02', name: machineNames.M02 },
  { id: 'M03', name: machineNames.M03 },
] as const

export type Machine = (typeof machines)[number]

type DashboardState = {
  machineId: Machine['id']
  network: boolean
  information: boolean
}

type DashboardAction =
  | { type: 'select'; machineId: Machine['id'] }
  | { type: 'toggle'; mode: 'network' | 'information' }

export const initialDashboard: DashboardState = {
  machineId: 'M02',
  network: false,
  information: false,
}

export function dashboardReducer(state: DashboardState, action: DashboardAction): DashboardState {
  if (action.type === 'select') {
    return { ...state, machineId: action.machineId }
  }
  return { ...state, [action.mode]: !state[action.mode] }
}
