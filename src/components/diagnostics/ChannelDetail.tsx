import { metricUnits, type MetricId } from '../../domain/telemetry'
import type { ChannelHistory } from '../../store/useSimulation'
import { measurementText, metricLabels, qualityLabels, sourceLabel, sourcesById, timeText, type Channel } from './presentation'
import { TelemetryTrace } from './TelemetryTrace'

export type GetHistory = (sourceId: string, metricId: MetricId) => ChannelHistory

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

export function ChannelDetail({ channel, getHistory, now, showMetric }: {
  channel: Channel; getHistory: GetHistory; now: number; showMetric: boolean;
}) {
  const sample = channel.current?.sample
  const source = sourcesById.get(channel.sourceId)
  return (
    <article className="channel-detail" aria-label="Szczegóły kanału">
      {showMetric && <h4>{metricLabels[channel.metricId]}</h4>}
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
