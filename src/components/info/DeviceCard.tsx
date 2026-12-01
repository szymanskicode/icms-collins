import type { Ref } from 'react'
import { compatibilityLabels } from '../../domain/deviceModels'
import type { TechnicalReference } from '../../domain/references'
import { deviceCategoryLabels, documentationUrl, type DeviceDetails } from './deviceDetails'

const referenceStatuses: Record<TechnicalReference['verificationStatus'], string> = {
  unverified: 'Źródło niezweryfikowane', verified: 'Źródło zweryfikowane', unavailable: 'Źródło niedostępne',
}

export function DeviceCard({ details, pinned, close, closeButton }: {
  details: DeviceDetails; pinned: boolean; close: () => void; closeButton: Ref<HTMLButtonElement>;
}) {
  const { model, instance, references } = details
  const documentation = [...new Set([model.documentation, ...model.specifications.map((spec) => spec.documentation)])]
  return (
    <>
      <header className="device-card-header">
        <div>
          <p className="muted">{deviceCategoryLabels[model.category]}{pinned && ' · Karta przypięta'}</p>
          <h3 id="device-card-title">{[model.manufacturer, model.model].filter(Boolean).join(' ')}</h3>
        </div>
        <button type="button" ref={closeButton} className="device-card-close" aria-label="Zamknij kartę urządzenia" onClick={close}>×</button>
      </header>
      {instance && <p className="device-placement">{instance.machineId ?? 'OT'} · {instance.port?.kind === 'io-link' && `P${instance.port.number} · `}{instance.placement}</p>}
      <p className="device-description">{model.shortDescription}</p>
      <span className="status-tag" data-compatibility={model.compatibilityStatus}>
        {model.compatibilityStatus} · {compatibilityLabels[model.compatibilityStatus]}
      </span>
      <dl className="device-facts">
        <div><dt>Rola w systemie</dt><dd>{model.systemRole}</dd></div>
        <div><dt>Powód doboru</dt><dd>{model.selectionReason}</dd></div>
        <div>
          <dt>Parametry w dokumentacji projektu</dt>
          <dd>{model.specifications.length ? (
            <ul>{model.specifications.map((spec) => (
              <li key={spec.description}>
                {spec.description}
                <small className="muted">{spec.status === 'design-assumption' ? 'Założenie projektowe' : 'Parametry niezweryfikowane'}</small>
              </li>
            ))}</ul>
          ) : 'Szczegóły w dokumentacji projektu.'}</dd>
        </div>
        {model.assumptionIds.length > 0 && <div>
          <dt>Powiązane założenia</dt>
          <dd><a href={documentationUrl('docs/PROJECT_ASSUMPTIONS.md')} target="_blank" rel="noopener noreferrer">{model.assumptionIds.join(', ')}</a></dd>
        </div>}
      </dl>
      <h4>Odnośniki</h4>
      <ul className="device-references">
        {documentation.map((path) => (
          <li key={path}><a href={documentationUrl(path)} target="_blank" rel="noopener noreferrer">{path.split('/').at(-1)}</a></li>
        ))}
        {references.map((reference) => (
          <li key={reference.id}>
            {reference.verificationStatus === 'unavailable' ? reference.id : (
              <a href={reference.url} target="_blank" rel="noopener noreferrer">
                {reference.productPage && 'Strona producenta · '}{reference.id}
              </a>
            )}
            <small className="muted">{referenceStatuses[reference.verificationStatus]}</small>
          </li>
        ))}
        {references.length > 0 && <li><a href={documentationUrl('docs/TECHNICAL_REFERENCES.md')} target="_blank" rel="noopener noreferrer">Rejestr źródeł technicznych</a></li>}
      </ul>
    </>
  )
}
