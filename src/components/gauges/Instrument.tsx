import { useLayoutEffect, useRef } from 'react'
import { maxContinuousSampleGapMs } from '../../domain/telemetry'
import { numberText } from '../telemetryLabels'
import { arcPath, gaugeCenter, gaugePoint, needleAngle, scaleBands, type Scale, type Threshold } from './scale'

const durationMs = 350
const ticks = [-135, -67.5, 0, 67.5, 135]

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
      if (number) number.textContent = numberText(reading)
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
  return (
    <div className="instrument">
      <svg ref={gauge} viewBox="0 0 128 83" className="gauge-face" aria-hidden="true">
        <path className="gauge-rail" d={arcPath(-135, 135, 41)} />
        {scaleBands(scale, thresholds).map(({ start, end, band }) => (
          <path key={start} className="gauge-segment" data-band={band} data-lower={start} data-upper={end}
            d={arcPath(needleAngle(start, scale), needleAngle(end, scale), 41)} />
        ))}
        {ticks.map((angle) => {
          const [x1, y1] = gaugePoint(angle, 31)
          const [x2, y2] = gaugePoint(angle, 35)
          return <line key={angle} className="gauge-tick" x1={x1} y1={y1} x2={x2} y2={y2} />
        })}
        {nominalAngle !== null && <path className="gauge-nominal" d="M61 2H67L64 9Z" transform={`rotate(${nominalAngle} 64 48)`} />}
        {value !== null && (
          <g ref={needle} className="gauge-needle" transform={rotation(value, scale)} data-target-angle={needleAngle(value, scale)}>
            <path d="M61.8 49L64 13L66.2 49Z" />
            <circle cx="64" cy="48" r="3.8" />
          </g>
        )}
      </svg>
      {value === null ? <div className="priority-value missing">— <small>{unit}</small></div> : (
        <div className="priority-value" data-reading={value}>
          <span ref={digits} className="instrument-number" aria-hidden="true">{numberText(value)}</span>
          <span className="sr-only">{numberText(value)}</span> <small>{unit}</small>
        </div>
      )}
      <div className="gauge-range">Skala {numberText(min)}–{numberText(max)} {unit}</div>
      {nominal !== undefined && <div className="gauge-nominal-label">Nominalnie {numberText(nominal)} {unit}{nominalNote && ` · ${nominalNote}`}</div>}
      {value !== null && (value < min || value > max) && <div className="gauge-range">Odczyt poza skalą</div>}
    </div>
  )
}
