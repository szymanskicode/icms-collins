import { useReducer, useRef, useState } from 'react'
import { Header } from './components/layout/Header'
import { MachineOverview } from './components/machines/MachineOverview'
import { Workbench } from './components/machines/Workbench'
import { TechnicianDashboard } from './components/diagnostics/TechnicianDashboard'
import { DeviceInformation } from './components/info/DeviceInformation'
import { NetworkPanel } from './components/network/NetworkPanel'
import { dashboardReducer, initialDashboard, machines } from './store/dashboard'
import { useSimulation } from './store/useSimulation'

export function Simulator() {
  const [state, dispatch] = useReducer(dashboardReducer, initialDashboard)
  const machine = machines.find(({ id }) => id === state.machineId) ?? machines[1]
  const simulation = useSimulation(machine.id)
  const result = simulation.results[machine.id]
  const [evidenceSources, setEvidenceSources] = useState<readonly string[]>([])
  const [networkOpen, setNetworkOpen] = useState(false)
  const networkTrigger = useRef<HTMLButtonElement>(null)
  function closeNetwork() {
    setNetworkOpen(false)
  }

  return (
    <main className="shell main" id="main" tabIndex={-1}>
      <Header
        onOpenNetwork={(trigger) => {
          networkTrigger.current = trigger
          setNetworkOpen(true)
        }}
        networkOpen={networkOpen}
        networkTriggerRef={networkTrigger}
        running={simulation.running}
        onToggleRunning={simulation.toggleRunning}
        onResetAll={simulation.resetAll}
      />
      <MachineOverview selected={machine.id} results={simulation.results} onSelect={(machineId) => dispatch({ type: 'select', machineId })} />
      <div className="dashboard" data-information="true">
        <DeviceInformation enabled>
          <Workbench
            machine={machine}
            controls={simulation.controls} onFaultChange={simulation.setFault}
            onResetMachine={simulation.resetMachine} elapsedSeconds={simulation.elapsedSeconds}
            evidenceSources={evidenceSources} onClearEvidence={() => setEvidenceSources([])}
            result={result} running={simulation.running}
          />
          <TechnicianDashboard result={result} getHistory={simulation.getHistory}
            alarmHistory={simulation.alarmHistory} onEvidence={setEvidenceSources} onAcknowledge={simulation.acknowledge} />
          <NetworkPanel open={networkOpen} snapshot={simulation.network} onClose={closeNetwork} restoreFocusRef={networkTrigger} />
        </DeviceInformation>
      </div>
    </main>
  )
}
