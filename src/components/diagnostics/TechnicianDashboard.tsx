import { useState } from 'react'
import type { MachineId } from '../../domain/telemetry'
import type { DiagnosticSnapshot } from '../../store/useSimulation'
import { ChannelBrowser, type ChannelFilter, type GetHistory } from './ChannelBrowser'
import { DiagnosticMessages } from './DiagnosticMessages'
import { PriorityMeasurements } from './PriorityMeasurements'
import { numberText, operatingLabels, severityLabels, signalLabel, timeText } from './presentation'

interface TechnicianProps {
  result: DiagnosticSnapshot
  alarmHistory: DiagnosticSnapshot['alarms']
  getHistory: GetHistory
  onEvidence: (sourceIds: readonly string[]) => void
  onAcknowledge: (alarmId: string) => void
}

interface ChannelSelection { filter: ChannelFilter; key: string | null }
const initialSelection: ChannelSelection = { filter: 'all', key: null }

export function TechnicianDashboard({ result, alarmHistory, getHistory, onEvidence, onAcknowledge }: TechnicianProps) {
  const [selections, setSelections] = useState<Partial<Record<MachineId, ChannelSelection>>>({})
  const { machineId, operatingState, severity, healthIndex, data, trends } = result
  const selection = selections[machineId] ?? initialSelection
  const duty = result.bands.find(({ configured }) => configured.signal === 'duty')?.observation

  function changeSelection(changes: Partial<ChannelSelection>) {
    setSelections((previous) => ({
      ...previous, [machineId]: { ...(previous[machineId] ?? initialSelection), ...changes },
    }))
  }

  function openChannel(key: string) {
    changeSelection({ filter: 'all', key })
    document.getElementById('channels-title')?.focus()
  }

  return (
    <section className="stack technician" aria-labelledby="technician-title">
      <div className="panel">
        <div className="panel-header">
          <h2 id="technician-title">Pulpit technika</h2>
          <span className="machine-id">{machineId}</span>
        </div>
        <dl className="readiness">
          <div>
            <dt>Diagnostyka</dt>
            <dd aria-live="polite"><span className="status-tag" data-severity={severity}>{severityLabels[severity]}</span></dd>
            {machineId === 'M03' && severity === 'UNKNOWN' && operatingState === 'RUNNING' && data.complete && !duty && (
              <small className="muted">Udział pracy pod obciążeniem wymaga 60 s ciągłych pomiarów.</small>
            )}
          </div>
          <div><dt>Stan pracy</dt><dd>{operatingLabels[operatingState]}</dd></div>
          <div><dt>Kondycja</dt><dd>{healthIndex === null ? 'Niedostępna' : `${healthIndex} / 100`}</dd></div>
          <div><dt>Kompletność danych decyzyjnych</dt><dd>{data.requiredGood} / {data.requiredTotal} · {data.complete ? 'Kompletne' : 'Niekompletne'}</dd></div>
        </dl>
        <p className="muted">Poprawne kanały {data.counts.GOOD} / {data.channels.length}</p>
      </div>
      <PriorityMeasurements result={result} onChannel={openChannel} getHistory={getHistory} />
      <DiagnosticMessages result={result} history={alarmHistory} onEvidence={onEvidence} onAcknowledge={onAcknowledge} />
      <section className="panel" aria-labelledby="trends-title">
        <h3 id="trends-title">Trendy diagnostyczne</h3>
        {machineId === 'M03' && <p className="duty-reading">Udział pracy pod obciążeniem <strong>{duty ? `${numberText(duty.value)}%` : 'Oczekiwanie na 60 s poprawnych danych'}</strong></p>}
        {trends.length === 0 ? <p className="muted">Oczekiwanie na porównywalną serię pomiarów.</p> : (
          <ul className="trend-list">
            {trends.map(({ signal, slopePerMinute, deviation, from, to, deteriorating, evidence }) => {
              const unit = evidence[0]?.sample.unit ?? ''
              return (
                <li key={signal}>
                  <div><strong>{signalLabel(machineId, signal)}</strong>{deteriorating && <span className="status-tag" data-severity="WARNING">Oddala się od bazy</span>}</div>
                  <span className="muted">Nachylenie {numberText(slopePerMinute)} {unit}/min · odchylenie {numberText(deviation)} {unit}</span>
                  <span className="muted"><time dateTime={new Date(from).toISOString()}>{timeText(from)}</time> – <time dateTime={new Date(to).toISOString()}>{timeText(to)}</time></span>
                </li>
              )
            })}
          </ul>
        )}
      </section>
      <ChannelBrowser result={result} filter={selection.filter} channelKey={selection.key}
        onFilter={(filter) => changeSelection({ filter })} onChannel={(key) => changeSelection({ key })} getHistory={getHistory} />
    </section>
  )
}
