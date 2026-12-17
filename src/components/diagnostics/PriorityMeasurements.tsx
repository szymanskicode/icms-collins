import { useId, useState } from 'react'
import { metricUnits } from '../../domain/telemetry'
import type { DiagnosticSnapshot } from '../../store/useSimulation'
import { Instrument } from '../gauges/Instrument'
import { LastGood, type GetHistory } from './ChannelDetail'
import { instrumentNominal, instrumentScale } from './instrumentConfig'
import { MeasurementInfoButton } from './MeasurementInfoButton'
import { MeasurementPopover } from './MeasurementPopover'
import { priorities, qualityLabels, severityLabels, sourceLabel } from './presentation'
import { TelemetryTrace } from './TelemetryTrace'

export function PriorityMeasurements({ result, getHistory }: {
  result: DiagnosticSnapshot; getHistory: GetHistory;
}) {
  const [opened, setOpened] = useState<{ label: string; anchor: HTMLButtonElement } | null>(null)
  const popoverId = useId()
  return (
    <section className="panel priority-panel" aria-labelledby="priority-title">
      <div className="panel-header">
        <h2 id="priority-title">Pomiary priorytetowe</h2>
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
          const active = result.alarms.find(({ signal: target, verified, level }) => target === signal && verified && level === 'ALARM')
            ?? result.alarms.find(({ signal: target, verified }) => target === signal && verified)
          const selection = opened?.label === label ? opened : null
          const thresholdStatus = active ? severityLabels[active.level]
            : result.alarms.some(({ signal: target }) => target === signal) ? 'Ocena niepotwierdzona'
              : bands.some(({ observation }) => observation !== null) ? 'Brak aktywnego alarmu'
                : bands.length ? 'Ocena niedostępna' : 'Pomiar informacyjny'
          return (
            <li className="priority-tile" key={`${result.machineId}/${label}`} aria-label={label} data-severity={active?.level}>
              <header className="measurement-heading">
                <div>
                  <h4>{label}</h4>
                  <span className="priority-source">{sourceLabel(sourceId)}{rms ? ' · maksimum RMS' : ''}</span>
                </div>
                <MeasurementInfoButton label={label} disabled={!channel} expanded={selection !== null} popoverId={popoverId}
                  onClick={(event) => {
                    if (selection) document.getElementById(popoverId)?.hidePopover()
                    else setOpened({ label, anchor: event.currentTarget })
                  }} />
              </header>
              <Instrument value={value} sampleAt={(rms ? observation?.at : channel?.current?.at) ?? null}
                unit={unit} scale={scale} thresholds={thresholds} nominal={nominal.value} nominalNote={nominal.note} />
              {value !== null ?
                <span className="priority-status" data-severity={active?.level}>{thresholdStatus}</span>
              : <>
                <span className="priority-status">Brak bieżącego pomiaru{channel && (channel.quality !== 'MISSING' || channel.lastGood)
                  ? ` · ${qualityLabels[channel.quality]}` : ''}</span>
                {channel && <LastGood channel={channel} showMetric={rms} />}
              </>}
              <TelemetryTrace histories={channels.map(({ sourceId, metricId }) => getHistory(sourceId, metricId))}
                now={result.assessedAt} unit={unit} scale={scale} compact />
              {selection && channel && <MeasurementPopover id={popoverId} label={label} anchor={selection.anchor}
                channel={channel} now={result.assessedAt} getHistory={getHistory} thresholds={thresholds} unit={unit}
                onDismiss={() => setOpened((current) => current === selection ? null : current)} />}
            </li>
          )
        })}
      </ul>
      <p className="muted limit-caption">Progi demonstracyjne</p>
    </section>
  )
}
