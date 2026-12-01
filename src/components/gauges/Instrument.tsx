import { useLayoutEffect, useRef } from 'react'
import { maxContinuousSampleGapMs } from '../../domain/telemetry'
import { numberText } from '../telemetryLabels'
import { arcPath, bandAt, gaugeCenter, gaugePoint, needleAngle, scaleBands, type Scale, type Threshold } from './scale'

const durationMs = 350
const readingFormatter = new Intl.NumberFormat('pl-PL', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const bandLabels = { NORMAL: 'Pasmo normalne', WARNING: 'Pasmo ostrzegawcze', ALARM: 'Pasmo alarmowe' }
const ringRadius = 54

interface InstrumentProps {
  value: number | null
  sampleAt: number | null
  unit: string
  scale: Scale
  thresholds: readonly Threshold[]
  nominal: number | undefined
  nominalNote: string | undefined
}

function rotation(value: number, scale: Scale) {
  return `rotate(${needleAngle(value, scale)} ${gaugeCenter.x} ${gaugeCenter.y})`
}

export function Instrument({ value, sampleAt, unit, scale, thresholds, nominal, nominalNote }: InstrumentProps) {
  const [min, max] = scale
  const gauge = useRef<SVGSVGElement>(null)
  const needle = useRef<SVGGElement>(null)
  const digits = useRef<HTMLSpanElement>(null)
  const drawn = useRef<number | null>(null)
  const previousSampleAt = useRef<number | null>(null)

  useLayoutEffect(() => {
    const pointer = needle.current
    const number = digits.current
    const face = gauge.current
    const previous = previousSampleAt.current
    previousSampleAt.current = sampleAt
    if (value === null || !pointer || !number || !face) {
      drawn.current = null
      return
    }

    const target = value
    const from = drawn.current
    const range: Scale = [min, max]
    function draw(reading: number) {
      pointer?.setAttribute('transform', rotation(reading, range))
      if (number) number.textContent = readingFormatter.format(reading)
      drawn.current = reading
    }

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const rect = face.getBoundingClientRect()
    const visible = rect.bottom > 0 && rect.top < window.innerHeight && rect.right > 0 && rect.left < window.innerWidth
    const continuous = previous !== null && sampleAt !== null && sampleAt > previous
      && sampleAt - previous <= maxContinuousSampleGapMs
    if (from === null || from === target || !continuous || reduced.matches || !visible || document.hidden) {
      draw(target)
      return
    }

    const origin = from
    const started = performance.now()
    let frame = 0
    function settle() {
      cancelAnimationFrame(frame)
      draw(target)
    }
    function animate(now: number) {
      const progress = Math.min(1, Math.max(0, (now - started) / durationMs))
      if (progress === 1) {
        draw(target)
        return
      }
      const eased = 1 - (1 - progress) ** 2
      draw(origin + (target - origin) * eased)
      frame = requestAnimationFrame(animate)
    }
    function onPreferenceChange(event: MediaQueryListEvent) {
      if (event.matches) settle()
    }
    function onVisibilityChange() {
      if (document.hidden) settle()
    }

    const observer = new IntersectionObserver(([entry]) => {
      if (entry && !entry.isIntersecting) settle()
    })
    observer.observe(face)
    reduced.addEventListener('change', onPreferenceChange)
    document.addEventListener('visibilitychange', onVisibilityChange)
    draw(origin)
    frame = requestAnimationFrame(animate)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      reduced.removeEventListener('change', onPreferenceChange)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [value, sampleAt, min, max])

  const nominalAngle = nominal === undefined || nominal < min || nominal > max ? null : needleAngle(nominal, scale)
  const zone = value === null ? null : bandAt(value, thresholds)
  const divisions = max >= 1000 ? 5 : 10
  const ticks = Array.from({ length: divisions * 2 + 1 }, (_, step) => ({
    value: min + (max - min) * step / (divisions * 2), major: step % 2 === 0,
  }))
  return (
    <div className="instrument">
      <div className="gauge-dial" data-zone={zone ?? 'MISSING'}>
        <svg ref={gauge} viewBox="0 0 128 128" className="gauge-face" aria-hidden="true">
          <circle className="gauge-shell" cx={gaugeCenter.x} cy={gaugeCenter.y} r="61.5" />
          {scaleBands(scale, thresholds).map(({ start, end, band }) => (
            <path key={start} className="gauge-segment" data-band={band} data-lower={start} data-upper={end}
              d={arcPath(needleAngle(start, scale), needleAngle(end, scale), ringRadius)} />
          ))}
          {ticks.map(({ value: tick, major }) => {
            const angle = needleAngle(tick, scale)
            const [x1, y1] = gaugePoint(angle, major ? 44.5 : 46.5)
            const [x2, y2] = gaugePoint(angle, 49)
            const edge = tick === min || tick === max
            const [x, y] = gaugePoint(angle, edge ? 44 : 39)
            return (
              <g key={tick}>
                <line className={major ? 'gauge-tick gauge-tick-major' : 'gauge-tick'} x1={x1} y1={y1} x2={x2} y2={y2} />
                {major && <text className="gauge-tick-label" x={x} y={y} data-wide={divisions === 5}>{numberText(tick)}</text>}
              </g>
            )
          })}
          {nominalAngle !== null && <line className="gauge-nominal" x1="64" y1="1" x2="64" y2="6"
            transform={`rotate(${nominalAngle} ${gaugeCenter.x} ${gaugeCenter.y})`} />}
          {value !== null && (
            <>
              <g ref={needle} className="gauge-needle" transform={rotation(value, scale)} data-target-angle={needleAngle(value, scale)}>
                <path d="M62 69L64 14L66 69Z" />
                <path className="gauge-needle-highlight" d="M64 14L64 64" />
              </g>
              <circle className="gauge-hub" cx={gaugeCenter.x} cy={gaugeCenter.y} r="4.8" />
            </>
          )}
        </svg>
        <div className="priority-value" data-reading={value ?? undefined} data-wide={divisions === 5 || undefined}>
          {value === null ? <span className="instrument-number">—</span> : <>
            <span ref={digits} className="instrument-number" aria-hidden="true">{readingFormatter.format(value)}</span>
            <span className="sr-only">{readingFormatter.format(value)}</span>
          </>}
          <small>{unit}</small>
        </div>
        {zone && zone !== 'INFO' && <span className="gauge-zone">{bandLabels[zone]}</span>}
      </div>
      {(nominal !== undefined || thresholds.length > 0) && (
        <div className="gauge-summary">
          {nominal !== undefined && (
            <div className="gauge-summary-tile gauge-nominal-label">
              <span>Nominalnie</span>{' '}<strong>{numberText(nominal)} {unit}</strong>
            </div>
          )}
          {thresholds.length > 0 && (
            <ul className="gauge-thresholds" aria-label="Progi ostrzeżenia i alarmu">
              {(['warning', 'alarm'] as const).map((level) => (
                <li className="gauge-summary-tile" data-level={level} key={level}>
                  <span>{level === 'warning' ? 'Ostrzeżenie' : 'Alarm'}</span>
                  {thresholds.map((threshold) => (
                    <strong key={threshold.direction}>{threshold.direction === 'low' ? '≤' : '≥'} {numberText(threshold[level])} {unit}</strong>
                  ))}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <div className="gauge-range">Skala {numberText(min)}–{numberText(max)} {unit}</div>
      {nominalNote && <div className="gauge-range">Wartość nominalna {nominalNote}</div>}
      {value !== null && (value < min || value > max) && <div className="gauge-range">Odczyt poza skalą</div>}
    </div>
  )
}
