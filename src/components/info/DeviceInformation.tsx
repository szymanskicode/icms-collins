import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { DeviceCard } from './DeviceCard'
import { compatibilityFinding } from '../../domain/deviceModels'
import { deviceDetails, resolveDeviceInstance, type DeviceIdentity } from './deviceDetails'

interface Target {
  id: string
  identity: DeviceIdentity
  anchor: HTMLButtonElement
}

interface OpenCard extends Target {
  pinned: boolean
  moveFocus: boolean
}

interface InformationContext {
  enabled: boolean
  openId: string | undefined
  enter: (target: Target) => void
  leave: (id: string) => void
  focus: (target: Target) => void
  blur: (id: string) => void
  pin: (target: Target, keyboard: boolean) => void
  remove: (id: string) => void
}

const Context = createContext<InformationContext | null>(null)
const popoverId = 'icms-device-card'

export function DeviceInformation({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  const [active, setActive] = useState<OpenCard | null>(null)
  const opened = useRef<OpenCard | null>(null)
  const hoveredAnchor = useRef<string | null>(null)
  const hoveredCard = useRef(false)
  const restoringFocus = useRef(false)
  const panel = useRef<HTMLElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const timer = useRef<number | undefined>(undefined)

  const publish = useCallback((next: OpenCard | null) => {
    window.clearTimeout(timer.current)
    if (opened.current?.id !== next?.id) hoveredCard.current = false
    opened.current = next
    setActive(next)
  }, [])

  const close = useCallback((restore: boolean) => {
    const previous = opened.current
    publish(null)
    if (restore && previous?.anchor.isConnected) {
      restoringFocus.current = true
      previous.anchor.focus({ preventScroll: true })
      restoringFocus.current = false
    }
  }, [publish])

  const remove = useCallback((id: string) => {
    if (hoveredAnchor.current === id) hoveredAnchor.current = null
    if (opened.current?.id === id) close(false)
  }, [close])

  function scheduleClose(id: string) {
    if (opened.current?.id !== id) return
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      const current = opened.current
      const focus = document.activeElement
      if (current?.id === id && !current.pinned && hoveredAnchor.current !== id && !hoveredCard.current
        && focus !== current.anchor && !panel.current?.contains(focus)) close(false)
    }, 240)
  }

  function preview(target: Target) {
    if (opened.current?.pinned || restoringFocus.current) return
    publish({ ...target, pinned: false, moveFocus: false })
  }

  useEffect(() => {
    if (!enabled) return
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape' && opened.current) {
        event.preventDefault()
        close(panel.current?.contains(document.activeElement) ?? false)
      }
    }
    function onPointer(event: PointerEvent) {
      const current = opened.current
      if (!current || !(event.target instanceof Node)) return
      if (!panel.current?.contains(event.target) && !current.anchor.contains(event.target)) close(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
      window.clearTimeout(timer.current)
    }
  }, [enabled, close])

  useLayoutEffect(() => {
    const card = panel.current
    if (!active || !enabled || !card) return
    const anchor = active.anchor
    const gap = 9
    const margin = 12

    function position() {
      if (!card) return
      const rect = anchor.getBoundingClientRect()
      const { innerWidth: width, innerHeight: height } = window
      if (!anchor.isConnected || rect.bottom <= 0 || rect.top >= height || rect.right <= 0 || rect.left >= width) {
        close(false)
        return
      }
      const fitsRight = rect.right + gap + card.offsetWidth <= width - margin
      const fitsLeft = rect.left - gap >= card.offsetWidth + margin
      const beside = fitsRight || fitsLeft
      const left = fitsRight ? rect.right + gap : fitsLeft ? rect.left - gap - card.offsetWidth : rect.left
      const below = height - margin - rect.bottom - gap
      const above = rect.top - gap - margin
      const placeBelow = below >= above
      const available = beside ? height - 2 * margin : Math.max(above, below)
      card.style.setProperty('--device-card-space', `${available}px`)
      const top = beside ? rect.top : placeBelow ? rect.bottom + gap : rect.top - gap - card.offsetHeight
      card.style.left = `${Math.max(margin, Math.min(left, width - card.offsetWidth - margin))}px`
      card.style.top = `${Math.max(margin, Math.min(top, height - card.offsetHeight - margin))}px`
    }

    position()
    if (active.moveFocus) closeButton.current?.focus({ preventScroll: true })
    window.addEventListener('scroll', position, true)
    window.addEventListener('resize', position)
    const observer = new ResizeObserver(position)
    observer.observe(card)
    return () => {
      window.removeEventListener('scroll', position, true)
      window.removeEventListener('resize', position)
      observer.disconnect()
    }
  }, [active, enabled, close])

  const details = enabled && active ? deviceDetails(active.identity) : null
  const portalTarget = active?.anchor.closest('dialog') ?? document.body
  return (
    <Context.Provider value={{
      enabled,
      openId: enabled ? active?.id : undefined,
      enter(target) {
        hoveredAnchor.current = target.id
        preview(target)
      },
      leave(id) {
        if (hoveredAnchor.current === id) hoveredAnchor.current = null
        scheduleClose(id)
      },
      focus: preview, blur: scheduleClose, remove,
      pin(target, keyboard) {
        if (opened.current?.id === target.id && opened.current.pinned) close(false)
        else publish({ ...target, pinned: true, moveFocus: keyboard })
      },
    }}>
      {children}
      {active && details && createPortal(
        <aside ref={panel} key={active.id} className="device-popover" id={popoverId} role="dialog" aria-labelledby="device-card-title"
          onPointerEnter={(event) => {
            if (event.pointerType === 'mouse') hoveredCard.current = true
          }}
          onPointerLeave={() => { hoveredCard.current = false; scheduleClose(active.id) }}
          onBlur={() => scheduleClose(active.id)}>
          <DeviceCard details={details} pinned={active.pinned} close={() => close(true)} closeButton={closeButton} />
        </aside>,
        portalTarget,
      )}
    </Context.Provider>
  )
}

export function DeviceHotspot({ identity, label, children, className, style, decorative = false, highlighted = false }: {
  identity: DeviceIdentity; label: string; children: ReactNode; className?: string; style?: CSSProperties; decorative?: boolean; highlighted?: boolean;
}) {
  const context = useContext(Context)
  const id = useId()
  const pointerActivating = useRef(false)
  const remove = context?.remove
  const enabled = context?.enabled ?? false
  const identityKey = identity.instanceId ?? identity.modelId
  useEffect(() => {
    if (enabled) return () => remove?.(id)
  }, [enabled, id, identityKey, remove])

  if (!context?.enabled) {
    return <span className={className} style={style} aria-hidden={decorative || undefined} data-highlight={highlighted}>{children}</span>
  }
  const expanded = context.openId === id
  const modelId = identity.modelId ?? resolveDeviceInstance(identity)?.modelId
  // The hardware audit lists the models and generic entries in the project BOM.
  const inBom = modelId !== undefined && compatibilityFinding(modelId) !== undefined
  return (
    <button type="button" className={`device-hotspot ${className ?? ''}`} style={style} data-highlight={highlighted} data-bom={inBom}
      aria-label={`Informacje o urządzeniu: ${label}`} aria-haspopup="dialog" aria-expanded={expanded}
      aria-controls={expanded ? popoverId : undefined}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') context.enter({ id, identity, anchor: event.currentTarget })
      }}
      onPointerLeave={() => context.leave(id)}
      onPointerDown={() => { pointerActivating.current = true }}
      onPointerCancel={() => { pointerActivating.current = false }}
      onFocus={(event) => {
        // A tap activates the button on click. Opening a preview on its intermediate focus can intercept the tap.
        if (!pointerActivating.current) context.focus({ id, identity, anchor: event.currentTarget })
        pointerActivating.current = false
      }}
      onBlur={() => { pointerActivating.current = false; context.blur(id) }}
      onClick={(event) => {
        pointerActivating.current = false
        context.pin({ id, identity, anchor: event.currentTarget }, event.detail === 0)
      }}>
      {children}
    </button>
  )
}
