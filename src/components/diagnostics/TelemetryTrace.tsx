import type { Scale } from '../gauges/scale'
import type { ChannelHistory } from '../../store/useSimulation'
import { numberText } from './presentation'
import { telemetryTrace } from './trace'

interface TraceProps {
  histories: readonly ChannelHistory[]
  now: number
  unit: string | null
  scale?: Scale
  compact?: boolean
}

export function TelemetryTrace({ histories, now, unit, scale, compact = false }: TraceProps) {
  const trace = telemetryTrace(histories, now, scale)
  if (!trace && !compact) return <p className="muted">Brak wartości liczbowych do wykresu z ostatnich 60 s.</p>
  return (
    <figure className={compact ? 'history-plot history-compact' : 'history-plot'} data-trend>
      <figcaption className={compact ? 'sr-only' : undefined}>
        Ostatnie 60 s · {trace ? `${trace.count} poprawnych próbek` : 'brak poprawnych próbek'}
        {trace && trace.segments > 1 ? ` · ${trace.segments - 1} przerw` : ''}
        {compact && trace ? ` · min. ${numberText(trace.min)} / maks. ${numberText(trace.max)} ${unit ?? ''}` : ''}
      </figcaption>
      <svg viewBox="0 0 300 60" preserveAspectRatio="none" aria-hidden="true">
        <path className="chart-grid" d="M4 6H296 M4 30H296 M4 54H296 M4 6V54 M77 6V54 M150 6V54 M223 6V54 M296 6V54" />
        {trace && <>
          <path className="chart-series" d={trace.path} data-segments={trace.segments} />
          {trace.markers.map(({ at, x, y }) => <circle key={at} cx={x} cy={y} r={compact ? 2 : 1.4} />)}
        </>}
      </svg>
      <div className="history-axis" aria-hidden="true">
        <span>−60 s</span>{!compact && <><span>−45 s</span><span>−30 s</span><span>−15 s</span></>}<span>Teraz</span>
      </div>
      {!compact && trace && <p className="muted">Min. {numberText(trace.min)} / maks. {numberText(trace.max)} {unit}</p>}
    </figure>
  )
}
