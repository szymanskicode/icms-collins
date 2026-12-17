import { useEffect, useRef, type CSSProperties } from 'react'
import type { FaultChange, SimulationControl } from '../../store/useSimulation'

interface FaultControlsProps {
  controls: readonly SimulationControl[]
  onFaultChange: FaultChange
  onResetMachine: () => void
}

export function FaultControls({ controls, onFaultChange, onResetMachine }: FaultControlsProps) {
  const disclosure = useRef<HTMLDetailsElement>(null)
  const trigger = useRef<HTMLElement>(null)
  const activeCount = controls.filter((control) => control.kind === 'severity' ? control.value > 0 : control.value).length

  useEffect(() => {
    function dismissOutside(event: PointerEvent) {
      const panel = disclosure.current
      if (panel?.open && event.target instanceof Node && !panel.contains(event.target)) panel.open = false
    }

    document.addEventListener('pointerdown', dismissOutside)
    return () => document.removeEventListener('pointerdown', dismissOutside)
  }, [])

  return (
    <details className="fault-disclosure" ref={disclosure} onKeyDown={(event) => {
      if (event.key !== 'Escape' || !event.currentTarget.open) return
      event.preventDefault()
      event.stopPropagation()
      event.currentTarget.open = false
      trigger.current?.focus({ preventScroll: true })
    }}>
      <summary ref={trigger}>
        Symulacja usterek
        {activeCount > 0 && (
          <span className="fault-active-count"><span className="sr-only">Aktywne ustawienia usterek </span>{activeCount}</span>
        )}
      </summary>
      <section className="fault-dropdown" aria-label="Symulacja usterek">
        <div className="fault-controls">
          {controls.map((control) => control.kind === 'severity' ? (
            <label className="fault-range" key={control.id} data-active={control.value > 0}>
              <span>{control.label}</span>
              <input
                type="range" min="0" max="100" step="1" value={control.value}
                style={{ '--fault-progress': control.value / 100 } as CSSProperties}
                aria-valuetext={`${control.value}%`}
                onChange={(event) => onFaultChange(control.id, event.currentTarget.valueAsNumber)}
              />
              <span className="fault-percentage" aria-hidden="true">{control.value}%</span>
            </label>
          ) : (
            <label className="fault-checkbox" key={control.id}>
              <input type="checkbox" checked={control.value} onChange={(event) => onFaultChange(control.id, event.currentTarget.checked)} />
              {control.label}
            </label>
          ))}
        </div>
        <button type="button" onClick={onResetMachine}>Resetuj usterki maszyny</button>
      </section>
    </details>
  )
}
