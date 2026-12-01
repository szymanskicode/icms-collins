import { useLayoutEffect, useRef } from 'react'
import type { Threshold } from '../gauges/scale'
import { ChannelDetail, type GetHistory } from './ChannelDetail'
import { metricLabels, numberText, type Channel } from './presentation'

interface MeasurementPopoverProps {
  id: string
  anchor: HTMLButtonElement
  label: string
  channel: Channel
  getHistory: GetHistory
  now: number
  thresholds?: readonly Threshold[]
  unit?: string
  onDismiss: () => void
}

export function MeasurementPopover({ id, anchor, label, channel, getHistory, now, thresholds = [], unit = '', onDismiss }: MeasurementPopoverProps) {
  const popup = useRef<HTMLDivElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)

  useLayoutEffect(() => {
    const element = popup.current
    if (!element) return
    element.showPopover()

    function position() {
      if (!element) return
      const bounds = anchor.getBoundingClientRect()
      if (bounds.bottom <= 0 || bounds.top >= window.innerHeight) {
        if (element.matches(':popover-open')) element.hidePopover()
        return
      }
      const margin = 12
      const gap = 8
      const width = element.offsetWidth
      const height = element.offsetHeight
      const right = bounds.right + gap
      const left = bounds.left - gap - width
      const below = bounds.bottom + gap
      const above = bounds.top - gap - height
      const side = right + width <= window.innerWidth - margin ? right : left >= margin ? left : null
      const x = side ?? bounds.left
      const y = side !== null ? bounds.top : below + height <= window.innerHeight - margin ? below : above
      element.style.left = `${Math.max(margin, Math.min(x, window.innerWidth - width - margin))}px`
      element.style.top = `${Math.max(margin, Math.min(y, window.innerHeight - height - margin))}px`
    }

    position()
    closeButton.current?.focus({ preventScroll: true })
    const observer = new ResizeObserver(position)
    observer.observe(element)
    window.addEventListener('resize', position)
    window.addEventListener('scroll', position, true)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', position)
      window.removeEventListener('scroll', position, true)
      if (element.matches(':popover-open')) element.hidePopover()
    }
  }, [anchor])

  function close() {
    popup.current?.hidePopover()
    anchor.focus({ preventScroll: true })
  }

  return (
    <div ref={popup} popover="auto" id={id} role="dialog" aria-labelledby={`${id}-title`}
      className="device-popover measurement-popover"
      onToggle={(event) => {
        if (event.newState === 'closed' && !event.currentTarget.matches(':popover-open')) onDismiss()
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return
        event.preventDefault()
        event.stopPropagation()
        close()
      }}>
      <header className="device-card-header">
        <h3 id={`${id}-title`}>{label}</h3>
        <button ref={closeButton} type="button" className="device-card-close" aria-label="Zamknij szczegóły pomiaru" onClick={close}>×</button>
      </header>
      {thresholds.length > 0 && (
        <ul className="measurement-popover-thresholds" aria-label="Progi ostrzeżenia i alarmu">
          {thresholds.map(({ direction, warning, alarm }) => {
            const sign = direction === 'low' ? '≤' : '≥'
            return <li key={direction}>Ostrzeżenie {sign} {numberText(warning)} {unit} · Alarm {sign} {numberText(alarm)} {unit}</li>
          })}
        </ul>
      )}
      <ChannelDetail channel={channel} getHistory={getHistory} now={now} showMetric={label !== metricLabels[channel.metricId]} />
    </div>
  )
}
