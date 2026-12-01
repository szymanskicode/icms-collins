import { machines, type Machine } from '../../store/dashboard'
import type { DiagnosticSnapshot } from '../../store/useSimulation'
import { operatingLabels, severityLabels } from '../telemetryLabels'

type MachineOverviewProps = {
  selected: Machine['id']
  results: Readonly<Record<Machine['id'], DiagnosticSnapshot>>
  onSelect: (id: Machine['id']) => void
}

export function MachineOverview({ selected, results, onSelect }: MachineOverviewProps) {
  return (
    <section className="machine-overview" aria-label="Wybór maszyny">
      {machines.map(({ id, name }) => {
        const { severity, healthIndex, operatingState, data } = results[id]
        return (
          <button className="machine-card" key={id} type="button" aria-pressed={id === selected} onClick={() => onSelect(id)}>
            <span className="machine-label">{id}</span>
            <strong>{name}</strong>
            <span className="status-tag" data-severity={severity}>{severityLabels[severity]}</span>
            <span className="machine-summary">
              <span>Stan <b>{operatingLabels[operatingState]}</b></span>
              <span>Kondycja <b>{healthIndex === null ? 'Niedostępna' : `${healthIndex}/100`}</b></span>
              <span>Dane decyzyjne <b>{data.requiredGood}/{data.requiredTotal}</b></span>
            </span>
          </button>
        )
      })}
    </section>
  )
}
