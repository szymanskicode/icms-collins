import type { MouseEventHandler } from 'react'

interface MeasurementInfoButtonProps {
  label: string
  expanded: boolean
  popoverId: string
  disabled?: boolean
  onClick: MouseEventHandler<HTMLButtonElement>
}

export function MeasurementInfoButton({ label, expanded, popoverId, disabled, onClick }: MeasurementInfoButtonProps) {
  return (
    <button type="button" className="measurement-info-button" aria-label={`Szczegóły: ${label}`}
      aria-haspopup="dialog" aria-expanded={expanded} aria-controls={expanded ? popoverId : undefined}
      disabled={disabled} onClick={onClick}>
      <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" focusable="false">
        <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.7" />
        <circle cx="12" cy="8" r="1" fill="currentColor" />
        <path d="M12 11.5v4.5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
      </svg>
    </button>
  )
}
