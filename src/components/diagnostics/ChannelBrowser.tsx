import { useId, useState, type KeyboardEvent } from 'react'
import type { MetricId } from '../../domain/telemetry'
import type { DiagnosticSnapshot } from '../../store/useSimulation'
import { LastGood, type GetHistory } from './ChannelDetail'
import { MeasurementInfoButton } from './MeasurementInfoButton'
import { MeasurementPopover } from './MeasurementPopover'
import { measurementText, metricLabels, qualityLabels, sourceLabel } from './presentation'

const filters = [
  { id: 'all', label: 'Wszystkie kanały' },
  { id: 'mechanical', label: 'Mechaniczne' },
  { id: 'electrical', label: 'Elektryczne' },
  { id: 'process', label: 'Procesowe' },
] as const

export type ChannelFilter = (typeof filters)[number]['id']

function category(metric: MetricId): Exclude<ChannelFilter, 'all'> {
  if (metric.startsWith('vibration') || metric.startsWith('acceleration')
    || metric === 'surfaceTemperature' || metric === 'speed' || metric === 'torque') return 'mechanical'
  if (metric === 'current' || metric === 'voltage' || metric === 'power' || metric === 'energy' || metric === 'frequency') return 'electrical'
  return 'process'
}

interface ChannelBrowserProps {
  result: DiagnosticSnapshot
  filter: ChannelFilter
  onFilter: (filter: ChannelFilter) => void
  getHistory: GetHistory
}

export function ChannelBrowser({ result, filter, onFilter, getHistory }: ChannelBrowserProps) {
  const [opened, setOpened] = useState<{ key: string; anchor: HTMLButtonElement } | null>(null)
  const popoverId = useId()
  const channels = result.data.channels.filter(({ metricId }) => filter === 'all' || category(metricId) === filter)

  function changeFilter(next: ChannelFilter) {
    setOpened(null)
    onFilter(next)
  }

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
      changeFilter(next.id)
      document.getElementById(`channel-tab-${next.id}`)?.focus()
    }
  }

  return (
    <section className="technician-section" aria-labelledby="channels-title">
      <h3 id="channels-title">Kanały pomiarowe</h3>
      <div className="channel-tabs" role="tablist" aria-label="Grupy kanałów">
        {filters.map(({ id, label }, index) => (
          <button type="button" role="tab" id={`channel-tab-${id}`} aria-controls="channel-panel"
            key={id} aria-selected={filter === id} tabIndex={filter === id ? 0 : -1}
            onClick={() => changeFilter(id)} onKeyDown={(event) => moveTab(event, index)}>{label}</button>
        ))}
      </div>
      <div id="channel-panel" role="tabpanel" aria-labelledby={`channel-tab-${filter}`}>
        <ul className="channel-list">
          {channels.map((channel) => {
            const label = metricLabels[channel.metricId]
            const source = sourceLabel(channel.sourceId)
            const selection = opened?.key === channel.key ? opened : null
            return (
              <li key={channel.key} className="channel-card">
                <header className="measurement-heading">
                  <div><h4>{label}</h4><small>{source}</small></div>
                  <MeasurementInfoButton label={`${label} · ${source}`} expanded={selection !== null} popoverId={popoverId}
                    onClick={(event) => {
                      if (selection) document.getElementById(popoverId)?.hidePopover()
                      else setOpened({ key: channel.key, anchor: event.currentTarget })
                    }} />
                </header>
                <div className="channel-value" data-quality={channel.quality}>
                  <strong>{channel.current ? measurementText(channel.current.sample) : 'Brak bieżącego pomiaru'}</strong>
                  {channel.quality !== 'GOOD' && <small>{qualityLabels[channel.quality]}</small>}
                </div>
                {!channel.current && <LastGood channel={channel} />}
                {selection && <MeasurementPopover id={popoverId} label={label} anchor={selection.anchor}
                  channel={channel} now={result.assessedAt} getHistory={getHistory}
                  onDismiss={() => setOpened((current) => current === selection ? null : current)} />}
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
