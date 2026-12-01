import { useReducer, useState } from 'react'
import { Header } from './components/layout/Header'
import { MachineOverview } from './components/machines/MachineOverview'
import { Workbench } from './components/machines/Workbench'
import { TechnicianDashboard } from './components/diagnostics/TechnicianDashboard'
import { DeviceInformation } from './components/info/DeviceInformation'
import { dashboardReducer, initialDashboard, machines } from './store/dashboard'
import { useSimulation } from './store/useSimulation'

export function App() {
  const [state, dispatch] = useReducer(dashboardReducer, initialDashboard)
  const machine = machines.find(({ id }) => id === state.machineId) ?? machines[1]
  const simulation = useSimulation(machine.id)
  const result = simulation.results[machine.id]
  const [evidenceSources, setEvidenceSources] = useState<readonly string[]>([])

  return (
    <>
      <a className="skip-link" href="#main">Przejdź do pulpitu</a>
      <Header
        network={state.network}
        information={state.information}
        onToggle={(mode) => {
          if (mode === 'network') simulation.setNetworkEnabled(!state.network)
          dispatch({ type: 'toggle', mode })
        }}
        running={simulation.running}
        onToggleRunning={simulation.toggleRunning}
        onResetAll={simulation.resetAll}
      />
      <main className="shell main" id="main" tabIndex={-1}>
        <h1>Monitoring maszyn</h1>
        <MachineOverview selected={machine.id} results={simulation.results} onSelect={(machineId) => dispatch({ type: 'select', machineId })} />
        <div className="dashboard" data-information={state.information}>
          <DeviceInformation enabled={state.information}>
            <Workbench
              machine={machine} network={simulation.network} onNetworkChange={simulation.changeNetwork} information={state.information}
              controls={simulation.controls} onFaultChange={simulation.setFault}
              onResetMachine={simulation.resetMachine} elapsedSeconds={simulation.elapsedSeconds}
              evidenceSources={evidenceSources} onClearEvidence={() => setEvidenceSources([])}
              result={result} running={simulation.running}
            />
            <TechnicianDashboard result={result} getHistory={simulation.getHistory}
              alarmHistory={simulation.alarmHistory} onEvidence={setEvidenceSources} onAcknowledge={simulation.acknowledge} />
          </DeviceInformation>
        </div>
      </main>
    </>
  )
}
