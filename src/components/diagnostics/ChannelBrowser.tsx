import type { KeyboardEvent } from 'react'
import { metricUnits, type MetricId } from '../../domain/telemetry'
import type { ChannelHistory, DiagnosticSnapshot } from '../../store/useSimulation'
import { measurementText, metricLabels, qualityLabels, sourceLabel, sourcesById, timeText, type Channel } from './presentation'
import { TelemetryTrace } from './TelemetryTrace'

const filters = [
  { id: 'all', label: 'Wszystkie kanały' },
  { id: 'mechanical', label: 'Mechaniczne' },
  { id: 'electrical', label: 'Elektryczne' },
  { id: 'process', label: 'Procesowe' },
] as const

export type ChannelFilter = (typeof filters)[number]['id']
export type GetHistory = (sourceId: string, metricId: MetricId) => ChannelHistory

function category(metric: MetricId): Exclude<ChannelFilter, 'all'> {
  if (metric.startsWith('vibration') || metric.startsWith('acceleration')
    || metric === 'surfaceTemperature' || metric === 'speed' || metric === 'torque') return 'mechanical'
  if (metric === 'current' || metric === 'voltage' || metric === 'power' || metric === 'energy' || metric === 'frequency') return 'electrical'
  return 'process'
}

export function LastGood({ channel, showMetric = false }: { channel: Channel; showMetric?: boolean }) {
  if (!channel.lastGood) return null
  const { sample } = channel.lastGood
  const timestamp = sample.sourceTimestamp ?? sample.receivedTimestamp
  return (
    <span className="last-good">
      Ostatni poprawny odczyt · {showMetric && `${metricLabels[channel.metricId]} · `}{measurementText(sample)} · <time dateTime={timestamp}>{timeText(timestamp)}</time>
    </span>
  )
}

function ChannelDetail({ channel, getHistory, now }: { channel: Channel; getHistory: GetHistory; now: number }) {
  const sample = channel.current?.sample
  const source = sourcesById.get(channel.sourceId)
  return (
    <article className="channel-detail" aria-label="Szczegóły kanału">
      <h4>{metricLabels[channel.metricId]}</h4>
      <p><strong>{sample ? measurementText(sample) : 'Brak bieżącego pomiaru'}</strong> · {qualityLabels[channel.quality]}</p>
      {!sample && <LastGood channel={channel} />}
      <dl className="channel-metadata">
        <div><dt>Źródło</dt><dd>{sourceLabel(channel.sourceId)} · {source?.modelId} · {channel.sourceId}</dd></div>
        <div><dt>Typ i komponent</dt><dd>{channel.sourceType} · {channel.componentId}</dd></div>
        <div><dt>Identyfikator i jednostka</dt><dd>{channel.metricId} · {metricUnits[channel.metricId] ?? '—'}</dd></div>
        <div><dt>Pochodzenie</dt><dd>{sample ? (sample.simulated ? 'Pomiar syntetyczny' : 'Pomiar rzeczywisty') : '—'}</dd></div>
        <div><dt>Czas źródła</dt><dd>{sample?.sourceTimestamp ? <time dateTime={sample.sourceTimestamp}>{timeText(sample.sourceTimestamp)}</time> : '—'}</dd></div>
        <div><dt>Czas odbioru</dt><dd>{sample ? <time dateTime={sample.receivedTimestamp}>{timeText(sample.receivedTimestamp)}</time> : '—'}</dd></div>
      </dl>
      <TelemetryTrace histories={[getHistory(channel.sourceId, channel.metricId)]} now={now} unit={metricUnits[channel.metricId]} />
    </article>
  )
}

interface ChannelBrowserProps {
  result: DiagnosticSnapshot
  filter: ChannelFilter
  channelKey: string | null
  onFilter: (filter: ChannelFilter) => void
  onChannel: (key: string) => void
  getHistory: GetHistory
}

export function ChannelBrowser({ result, filter, channelKey, onFilter, onChannel, getHistory }: ChannelBrowserProps) {
  const channels = result.data.channels.filter(({ metricId }) => filter === 'all' || category(metricId) === filter)
  const selected = channels.find(({ key }) => key === channelKey)

  function moveTab(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let target: number
    switch (event.key) {
      case 'ArrowLeft': target = (index + filters.length - 1) % filters.length; break
      case 'ArrowRight': target = (index + 1) % filters.length; break
      case 'Home': target = 0; break
      case 'End': target = filters.length - 1; break
      default: return
    }
    event.preventDefault()
    const next = filters[target]
    if (next) {
      onFilter(next.id)
      document.getElementById(`channel-tab-${next.id}`)?.focus()
    }
  }

  return (
    <section className="panel" aria-labelledby="channels-title">
      <h3 id="channels-title" tabIndex={-1}>Kanały pomiarowe</h3>
      <div className="channel-tabs" role="tablist" aria-label="Grupy kanałów">
        {filters.map(({ id, label }, index) => (
          <button type="button" role="tab" id={`channel-tab-${id}`} aria-controls="channel-panel"
            key={id} aria-selected={filter === id} tabIndex={filter === id ? 0 : -1}
            onClick={() => onFilter(id)} onKeyDown={(event) => moveTab(event, index)}>{label}</button>
        ))}
      </div>
      <div id="channel-panel" role="tabpanel" aria-labelledby={`channel-tab-${filter}`}>
        {selected && <ChannelDetail channel={selected} now={result.assessedAt} getHistory={getHistory} />}
        <ul className="channel-list">
          {channels.map((channel) => (
            <li key={channel.key}>
              <button type="button" className="channel-row" aria-pressed={channel.key === channelKey} onClick={() => onChannel(channel.key)}>
                <span><strong>{metricLabels[channel.metricId]}</strong><small>{sourceLabel(channel.sourceId)}</small></span>
                <span className="channel-value">
                  <strong>{channel.current ? measurementText(channel.current.sample) : 'Brak bieżącego pomiaru'}</strong>
                  {channel.quality !== 'GOOD' && <small>{qualityLabels[channel.quality]}</small>}
                </span>
              </button>
              {!channel.current && <LastGood channel={channel} />}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
