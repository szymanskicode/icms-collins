import brandIcon from '../../assets/icms.svg'

type HeaderProps = {
  network: boolean
  information: boolean
  onToggle: (mode: 'network' | 'information') => void
  running: boolean
  onToggleRunning: () => void
  onResetAll: () => void
}

export function Header({ network, information, onToggle, running, onToggleRunning, onResetAll }: HeaderProps) {
  return (
    <header className="topbar">
      <div className="shell topbar-inner">
        <div className="brand">
          <img src={brandIcon} alt="" width="38" height="38" />
          <strong>ICMS</strong>
          <span className="badge">Tryb demonstracyjny</span>
        </div>
        <div className="toolbar" role="group" aria-label="Sterowanie pulpitem">
          <button type="button" onClick={onToggleRunning}>{running ? 'Wstrzymaj symulację' : 'Wznów symulację'}</button>
          <button type="button" aria-pressed={network} onClick={() => onToggle('network')}>Diagnostyka sieci</button>
          <button type="button" aria-pressed={information} onClick={() => onToggle('information')}>Tryb informacyjny</button>
          <button type="button" onClick={onResetAll}>Resetuj wszystkie usterki</button>
        </div>
      </div>
    </header>
  )
}
