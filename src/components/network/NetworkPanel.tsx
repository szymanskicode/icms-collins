import { useLayoutEffect, useRef, type RefObject } from 'react'
import type { NetworkSnapshot } from '../../store/useSimulation'
import { NetworkTopology } from './NetworkTopology'

export function NetworkPanel({ open, snapshot, onClose, restoreFocusRef }: {
  open: boolean
  snapshot: NetworkSnapshot
  onClose: () => void
  restoreFocusRef: RefObject<HTMLButtonElement | null>
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const hasOpened = useRef(false)

  useLayoutEffect(() => {
    const element = dialog.current
    if (!element) return
    if (open && !element.open) {
      element.showModal()
      hasOpened.current = true
    } else if (!open && element.open) {
      element.close()
      if (hasOpened.current) restoreFocusRef.current?.focus()
    }
  }, [open, restoreFocusRef])

  return (
    <dialog ref={dialog} className="network-modal" aria-labelledby="network-title" onCancel={(event) => {
      event.preventDefault()
      onClose()
    }} onClick={(event) => {
      if (event.target === dialog.current) onClose()
    }}>
      <div className="network-modal-heading">
        <div>
          <h2 id="network-title">Topologia sieci</h2>
          <p className="muted">Poglądowa topologia projektu · ścieżki komunikacji</p>
        </div>
        <button type="button" autoFocus onClick={onClose}>Zamknij</button>
      </div>
      <p className="network-modal-note">To widok architektury referencyjnej. Symulator nie łączy się z siecią OT ani nie zmienia pomiarów.</p>
      <NetworkTopology snapshot={snapshot} />
    </dialog>
  )
}
