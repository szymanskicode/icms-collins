import { useEffect, useRef, useState } from 'react'
import type { MachineId } from '../../domain/telemetry'
import { numberText } from '../telemetryLabels'

const centers: Record<MachineId, readonly [number, number, number]> = {
  M01: [268, 151, 11],
  M02: [441, 165, 21],
  M03: [271, 153, 13],
}

export function SchematicMotion({ id, rpm, running }: { id: MachineId; rpm: number | null; running: boolean }) {
  const overlay = useRef<SVGSVGElement>(null)
  const [visible, setVisible] = useState(false)
  const [x, y, radius] = centers[id]
  useEffect(() => {
    const element = overlay.current
    if (!element) return
    const observer = new IntersectionObserver(([entry]) => setVisible(entry?.isIntersecting ?? false))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  const moving = rpm !== null && rpm > 0
  const revolutionMs = moving ? Math.max(850, 2200 - rpm / 2) : 1800
  return (
    <svg ref={overlay} className="schematic-motion" viewBox="0 0 640 290" aria-hidden="true">
      <g transform={`translate(${x} ${y})`}>
        <circle r={radius} className="schematic-motion-ring" />
        <g className="schematic-rotor" data-moving={moving} data-active={visible && running}
          style={{ animationDuration: `${revolutionMs}ms` }}>
          <path d={`M0 ${-radius + 3}V-3 M${radius - 3} 0H3 M0 ${radius - 3}V3 M${-radius + 3} 0H-3`} />
          <circle r="2" />
        </g>
      </g>
    </svg>
  )
}

export function measuredRotationText(rpm: number | null) {
  return rpm === null ? 'Brak bieżącego odczytu obrotów' : `Ruch poglądowy · ${numberText(rpm)} obr./min (symulacja)`
}
