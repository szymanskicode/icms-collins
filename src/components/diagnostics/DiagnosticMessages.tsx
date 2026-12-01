import { useState } from 'react'
import type { MetricId } from '../../domain/telemetry'
import type { DiagnosticSnapshot } from '../../store/useSimulation'
import { measurementText, metricLabels, qualityLabels, severityLabels, signalLabel, sourceLabel, timeText, type Reading } from './presentation'
import { LastGood } from './ChannelBrowser'

interface DiagnosticMessagesProps {
  result: DiagnosticSnapshot
  history: DiagnosticSnapshot['alarms']
  onEvidence: (sources: readonly string[]) => void
  onAcknowledge: (alarmId: string) => void
}

function Evidence({ evidence, onEvidence }: { evidence: readonly Reading[]; onEvidence: DiagnosticMessagesProps['onEvidence'] }) {
  return (
    <details className="message-evidence">
      <summary>Dowody ({evidence.length})</summary>
      <button type="button" onClick={() => onEvidence([...new Set(evidence.map(({ sample }) => sample.sourceId))])}>Wyróżnij źródła na schemacie</button>
      <ul>
        {evidence.map(({ sample, key, at }) => {
          const timestamp = sample.sourceTimestamp ?? sample.receivedTimestamp
          return (
            <li key={`${key}/${at}`}>
              {sourceLabel(sample.sourceId)} · {metricLabels[sample.metricId as MetricId] ?? sample.metricId} · <strong>{measurementText(sample)}</strong>
              <span className="muted"><time dateTime={timestamp}>{timeText(timestamp)}</time></span>
            </li>
          )
        })}
      </ul>
    </details>
  )
}

export function DiagnosticMessages({ result, history, onEvidence, onAcknowledge }: DiagnosticMessagesProps) {
  const [expanded, setExpanded] = useState(false)
  const total = result.alarms.length + result.hypotheses.length + result.dataEvents.length

  return (
    <section className="panel diagnostic-messages" aria-labelledby="messages-title">
      <div className="panel-header">
        <h3 id="messages-title">Komunikaty <span className="message-count">{total}</span></h3>
        <button type="button" className="message-toggle" aria-expanded={expanded} aria-controls="message-content"
          onClick={() => setExpanded(!expanded)}>{expanded ? 'Zwiń komunikaty' : 'Pokaż komunikaty'}</button>
      </div>
      <div className="message-content" id="message-content" data-expanded={expanded}>
        {total === 0 && <p className="muted">Brak aktywnych komunikatów.</p>}
        {result.alarms.map((alarm) => {
          const date = new Date(alarm.activatedAt).toISOString()
          return (
            <article className="diagnostic-message" key={alarm.id} data-severity={alarm.verified ? alarm.level : 'UNKNOWN'} aria-label={`Komunikat: ${signalLabel(result.machineId, alarm.signal)}`}>
              <div className="message-heading">
                <h4>{signalLabel(result.machineId, alarm.signal)} <small>· {alarm.direction === 'low' ? 'poniżej progu' : 'powyżej progu'}</small></h4>
                <span className="status-tag" data-severity={alarm.verified ? alarm.level : 'UNKNOWN'}>{severityLabels[alarm.level]}{alarm.verified ? '' : ' · niepotwierdzony'}</span>
              </div>
              <p className="muted">Aktywacja <time dateTime={date}>{timeText(date)}</time></p>
              <p>Uprawniony technik: sprawdzić wskazany punkt pomiarowy i warunki pracy.</p>
              {!alarm.verified && <p className="muted">Dowody pochodzą z ostatniej potwierdzonej oceny.</p>}
              <Evidence evidence={alarm.evidence} onEvidence={onEvidence} />
              <button type="button" disabled={alarm.acknowledged} onClick={() => onAcknowledge(alarm.id)}>
                {alarm.acknowledged ? 'Odczytano' : 'Oznacz jako odczytany'}
              </button>
            </article>
          )
        })}
        {result.hypotheses.map((hypothesis) => {
          const at = Math.max(...hypothesis.evidence.map((reading) => reading.at))
          return (
            <article className="diagnostic-message" key={`${hypothesis.id}/${hypothesis.evidence[0]?.key}`}>
              <div className="message-heading"><h4>{hypothesis.title}</h4><span className="status-tag">{hypothesis.id} · hipoteza</span></div>
              <p className="muted"><time dateTime={new Date(at).toISOString()}>{timeText(at)}</time></p>
              <p>{hypothesis.recommendation}</p>
              <Evidence evidence={hypothesis.evidence} onEvidence={onEvidence} />
            </article>
          )
        })}
        {result.dataEvents.map((event) => (
          <article className="diagnostic-message" key={event.id}>
            <div className="message-heading"><h4>{event.title}</h4><span className="status-tag">R010 · dane</span></div>
            <p>{event.recommendation}</p>
            <details className="message-evidence">
              <summary>Kanały z problemem ({event.channels.length})</summary>
              <ul>
                {event.channels.map((channel) => (
                  <li key={channel.key}>
                    {sourceLabel(channel.sourceId)} · {metricLabels[channel.metricId]} · {qualityLabels[channel.quality]}
                    <LastGood channel={channel} />
                  </li>
                ))}
              </ul>
            </details>
          </article>
        ))}
        {history.length > 0 && (
          <details className="alarm-history">
            <summary>Historia alarmów i ostrzeżeń ({history.length})</summary>
            <ul>
              {history.map((alarm) => (
                <li key={`${alarm.id}/${alarm.activatedAt}`}>
                  <strong>{severityLabels[alarm.level]} · {signalLabel(result.machineId, alarm.signal)}</strong>
                  <span className="muted"><time dateTime={new Date(alarm.activatedAt).toISOString()}>{timeText(alarm.activatedAt)}</time></span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </section>
  )
}
