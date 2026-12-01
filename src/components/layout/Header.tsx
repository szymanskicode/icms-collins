import type { Ref } from 'react'

type HeaderProps = {
  onOpenNetwork: (trigger: HTMLButtonElement) => void
  networkOpen: boolean
  networkTriggerRef: Ref<HTMLButtonElement>
  running: boolean
  onToggleRunning: () => void
  onResetAll: () => void
}

export function Header({ onOpenNetwork, networkOpen, networkTriggerRef, running, onToggleRunning, onResetAll }: HeaderProps) {
  return (
    <header className="simulator-heading">
      <h1>Monitoring maszyn</h1>
      <div className="toolbar" role="group" aria-label="Sterowanie symulatorem">
        <button ref={networkTriggerRef} type="button" aria-haspopup="dialog" aria-expanded={networkOpen} onClick={(event) => onOpenNetwork(event.currentTarget)}>Pokaż topologię sieci</button>
        <button type="button" onClick={onToggleRunning}>{running ? 'Wstrzymaj symulację' : 'Wznów symulację'}</button>
        <button type="button" onClick={onResetAll}>Resetuj wszystkie usterki</button>
      </div>
    </header>
  )
}
