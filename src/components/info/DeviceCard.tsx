import type { Ref } from 'react'
import { compatibilityFinding, compatibilityLabels } from '../../domain/deviceModels'
import { compatibilityChecks } from './compatibilityDetails'
import type { TechnicalReference } from '../../domain/references'
import { deviceCategoryLabels, type DeviceDetails } from './deviceDetails'

const referenceStatuses: Record<TechnicalReference['verificationStatus'], string> = {
  unverified: 'Źródło niezweryfikowane', verified: 'Źródło zweryfikowane', unavailable: 'Źródło niedostępne',
}

export function DeviceCard({ details, pinned, close, closeButton }: {
  details: DeviceDetails; pinned: boolean; close: () => void; closeButton: Ref<HTMLButtonElement>;
}) {
  const { model, instance, references } = details
  const audit = compatibilityFinding(model.id)
  const pending = compatibilityChecks(model)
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
        {pending.length > 0 && <div className="device-confirmation"><dt>Do potwierdzenia</dt><dd>
          <ul>{pending.map((detail) => <li key={detail}>{detail}</li>)}</ul>
        </dd></div>}
        {audit && <div><dt>Ustalenia audytu</dt><dd>{audit.evidence}</dd></div>}
        <div><dt>Rola w systemie</dt><dd>{model.systemRole}</dd></div>
        <div><dt>Powód doboru</dt><dd>{model.selectionReason}</dd></div>
        {!audit && model.specifications.length > 0 && <div>
          <dt>Parametry w dokumentacji projektu</dt>
          <dd>
            <ul>{model.specifications.map((spec) => (
              <li key={spec.description}>
                {spec.description}
                <small className="muted">{spec.status === 'design-assumption' ? 'Założenie projektowe' : 'Parametry niezweryfikowane'}</small>
              </li>
            ))}</ul>
          </dd>
        </div>}
      </dl>
      {references.length > 0 && <><h4>Źródła techniczne</h4>
      <ul className="device-references">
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
      </ul></>}
    </>
  )
}
