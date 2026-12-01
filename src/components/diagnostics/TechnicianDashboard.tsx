import { useState, type ReactNode } from 'react'
import type { MachineId } from '../../domain/telemetry'
import type { DiagnosticSnapshot } from '../../store/useSimulation'
import { ChannelBrowser, type ChannelFilter } from './ChannelBrowser'
import type { GetHistory } from './ChannelDetail'
import { DiagnosticMessages } from './DiagnosticMessages'
import { PriorityMeasurements } from './PriorityMeasurements'
import { numberText, operatingLabels, severityLabels, signalLabel, timeText } from './presentation'

interface TechnicianProps {
  machinePicker: ReactNode
  result: DiagnosticSnapshot
  alarmHistory: DiagnosticSnapshot['alarms']
  getHistory: GetHistory
}

export function TechnicianDashboard({ machinePicker, result, alarmHistory, getHistory }: TechnicianProps) {
  const [filters, setFilters] = useState<Partial<Record<MachineId, ChannelFilter>>>({})
  const { machineId, operatingState, severity, healthIndex, data, trends } = result
  const duty = result.bands.find(({ configured }) => configured.signal === 'duty')?.observation

  return (
    <section className="panel technician" aria-labelledby="technician-title">
      <header className="panel-header">
        <h2 id="technician-title">Pulpit technika</h2>
      </header>
      <div className="technician-section">
        <h3>Wybór maszyny</h3>
        {machinePicker}
      </div>
      <section className="technician-section" aria-labelledby="readiness-title">
        <h3 id="readiness-title">Stan wybranej maszyny</h3>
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
          <div>
            <dt>Kompletność danych decyzyjnych</dt>
            <dd>{data.requiredGood} / {data.requiredTotal} · {data.complete ? 'Kompletne' : 'Niekompletne'}</dd>
            <dd className="readiness-note">Poprawne kanały {data.counts.GOOD} / {data.channels.length}</dd>
          </div>
        </dl>
      </section>
      <PriorityMeasurements key={machineId} result={result} getHistory={getHistory} />
      <DiagnosticMessages result={result} history={alarmHistory} />
      <section className="technician-section" aria-labelledby="trends-title">
        <h3 id="trends-title">Trendy diagnostyczne</h3>
        {machineId === 'M03' && <p className="duty-reading">Udział pracy pod obciążeniem <strong>{duty ? `${numberText(duty.value)}%` : 'Oczekiwanie na 60 s poprawnych danych'}</strong></p>}
        {trends.length === 0 ? <p className="muted">Oczekiwanie na porównywalną serię pomiarów.</p> : (
          <ul className="trend-list">
            {trends.map(({ signal, slopePerMinute, deviation, from, to, deteriorating, evidence }) => {
              const unit = evidence[0]?.sample.unit ?? ''
              return (
                <li key={signal} className="trend-card" data-deteriorating={deteriorating}>
                  <header className="trend-card-header">
                    <h4>{signalLabel(machineId, signal)}</h4>
                    {deteriorating && <span className="status-tag" data-severity="WARNING">Oddala się od bazy</span>}
                  </header>
                  <dl className="trend-metrics">
                    <div><dt>Nachylenie</dt><dd>{numberText(slopePerMinute)} <small>{unit}/min</small></dd></div>
                    <div><dt>Odchylenie</dt><dd>{numberText(deviation)} <small>{unit}</small></dd></div>
                  </dl>
                  <p className="trend-window">
                    <span>Okno analizy</span>
                    <span><time dateTime={new Date(from).toISOString()}>{timeText(from)}</time> – <time dateTime={new Date(to).toISOString()}>{timeText(to)}</time></span>
                  </p>
                </li>
              )
            })}
          </ul>
        )}
      </section>
      <ChannelBrowser key={`channels-${machineId}`} result={result} filter={filters[machineId] ?? 'all'}
        onFilter={(filter) => setFilters((previous) => ({ ...previous, [machineId]: filter }))} getHistory={getHistory} />
    </section>
  )
}
