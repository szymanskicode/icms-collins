import { metricUnits } from '../../domain/telemetry'
import type { DiagnosticSnapshot } from '../../store/useSimulation'
import { Instrument } from '../gauges/Instrument'
import { bandAt } from '../gauges/scale'
import { LastGood, type GetHistory } from './ChannelBrowser'
import { instrumentNominal, instrumentScale } from './instrumentConfig'
import { numberText, priorities, qualityLabels, severityLabels, sourceLabel } from './presentation'
import { TelemetryTrace } from './TelemetryTrace'

const bandLabels = { NORMAL: 'Pasmo normalne', WARNING: 'Pasmo ostrzegawcze', ALARM: 'Pasmo alarmowe' }

export function PriorityMeasurements({ result, onChannel, getHistory }: {
  result: DiagnosticSnapshot; onChannel: (key: string) => void; getHistory: GetHistory;
}) {
  return (
    <section className="panel" aria-labelledby="priority-title">
      <div className="panel-header">
        <h3 id="priority-title">Pomiary priorytetowe</h3>
        <span className="muted">Dane syntetyczne</span>
      </div>
      <ul className="priority-grid">
        {priorities[result.machineId].map(({ label, source, metric, signal }) => {
          const sourceId = `${result.machineId}:${source}`
          const bands = result.bands.filter(({ configured }) => configured.signal === signal)
          const rms = metric === 'rms'
          const observation = rms ? bands[0]?.observation : null
          const channels = result.data.channels.filter((channel) => channel.sourceId === sourceId && (rms
            ? channel.metricId.startsWith('vibrationVelocityRms') : channel.metricId === metric))
          const channel = observation ? channels.find(({ key }) => key === observation.primary)
            : channels.reduce<(typeof channels)[number] | undefined>((latest, item) =>
              !latest || (item.lastGood?.at ?? -Infinity) > (latest.lastGood?.at ?? -Infinity) ? item : latest, undefined)
          const current = rms ? observation?.value : channel?.current?.sample.value
          const value = typeof current === 'number' ? current : null
          const unit = metricUnits[rms ? 'vibrationVelocityRmsX' : metric] ?? ''
          const scale = instrumentScale(result.machineId, metric)
          const nominal = instrumentNominal(result.machineId, metric, signal, bands)
          const thresholds = bands.flatMap(({ effective }) => effective ? [{
            direction: effective.direction, warning: effective.levels.WARNING.trigger, alarm: effective.levels.ALARM.trigger,
          }] : [])
          const zone = value === null ? null : bandAt(value, thresholds)
          const active = result.alarms.find(({ signal: target, verified, level }) => target === signal && verified && level === 'ALARM')
            ?? result.alarms.find(({ signal: target, verified }) => target === signal && verified)
          const thresholdStatus = active ? severityLabels[active.level]
            : result.alarms.some(({ signal: target }) => target === signal) ? 'Ocena niepotwierdzona'
              : bands.some(({ observation }) => observation !== null) ? 'Brak aktywnego alarmu'
                : bands.length ? 'Ocena niedostępna' : 'Pomiar informacyjny'
          return (
            <li className="priority-tile" key={`${result.machineId}/${label}`} aria-label={label} data-severity={active?.level}>
              <button type="button" className="priority-open" disabled={!channel} aria-label={`Szczegóły: ${label}`}
                onClick={() => channel && onChannel(channel.key)}>
                <span className="priority-label">{label}</span><span aria-hidden="true">↗</span>
              </button>
              <span className="priority-source">{sourceLabel(sourceId)}{rms ? ' · maksimum RMS' : ''}</span>
              <Instrument value={value} sampleAt={(rms ? observation?.at : channel?.current?.at) ?? null}
                unit={unit} scale={scale} thresholds={thresholds} nominal={nominal.value} nominalNote={nominal.note} />
              {value !== null ? <>
                {zone && zone !== 'INFO' && <span className="gauge-zone" data-zone={zone}>{bandLabels[zone]}</span>}
                <span className="priority-status" data-severity={active?.level}>{thresholdStatus}</span>
              </> : <>
                <span className="priority-status">Brak bieżącego pomiaru{channel && (channel.quality !== 'MISSING' || channel.lastGood)
                  ? ` · ${qualityLabels[channel.quality]}` : ''}</span>
                {channel && <LastGood channel={channel} showMetric={rms} />}
              </>}
              {thresholds.length > 0 && <ul className="priority-limits" aria-label="Progi ostrzeżenia i alarmu">
                {thresholds.map(({ direction, warning, alarm }) => (
                  <li key={direction}>{direction === 'low' ? '≤' : '≥'} {numberText(warning)} / {numberText(alarm)} {unit}</li>
                ))}
              </ul>}
              <TelemetryTrace histories={channels.map(({ sourceId, metricId }) => getHistory(sourceId, metricId))}
                now={result.assessedAt} unit={unit} scale={scale} compact />
            </li>
          )
        })}
      </ul>
      <p className="muted limit-caption">Progi demonstracyjne · ostrzeżenie / alarm</p>
    </section>
  )
}
