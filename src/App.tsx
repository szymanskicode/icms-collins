import { useEffect, useRef, useState } from 'react'
import pumpDrawing from './assets/icms-cover-pump.webp'
import documentationPdf from '../output/pdf/ICMS_dokument_techniczny_A4.pdf?url'
import schematicPdf from '../output/pdf/ICMS_schemat_techniczny_A3.pdf?url'
import { Simulator } from './Simulator'
import './project.css'

const documents = {
  dokumentacja: {
    label: 'Dokumentacja',
    title: 'Dokumentacja techniczna',
    description: 'Dobór sprzętu, sieć OT, przepływ danych, reguły diagnostyczne i zestawienie materiałów.',
    url: documentationPdf,
    filename: 'ICMS_dokument_techniczny_A4.pdf',
  },
  schemat: {
    label: 'Schemat',
    title: 'Schemat techniczny',
    description: 'Topologia trzech cel, zasilanie i ścieżki danych od czujników oraz sterowników do panelu technika.',
    url: schematicPdf,
    filename: 'ICMS_schemat_techniczny_A3.pdf',
  },
} as const

const projectSections = [
  { id: 'schemat', label: documents.schemat.label },
  { id: 'dokumentacja', label: documents.dokumentacja.label },
  { id: 'symulacja', label: 'Symulator' },
] as const

type ProjectPage = 'start' | (typeof projectSections)[number]['id']

const pdfPreviews = import.meta.glob<string>('./assets/pdf-preview/*.webp', {
  eager: true, import: 'default', query: '?url',
})

function currentPage(): ProjectPage {
  return projectSections.find(({ id }) => window.location.hash === `#/${id}`)?.id ?? 'start'
}

function projectHref(page: ProjectPage) {
  return page === 'start' ? '#/' : `#/${page}`
}

function Landing() {
  return (
    <main className="shell project-landing">
      <div className="project-cover">
        <div className="project-intro">
          <h1>Industrial Condition<br />Monitoring System</h1>
          <p className="project-lead">Monitoring kondycji maszyn z Balluff BAV002N.</p>
          <p className="project-author"><span className="sr-only">Autor projektu </span>Piotr Szymański</p>
          <a className="project-action" href={projectHref(projectSections[0].id)}>
            Przeglądaj projekt <span aria-hidden="true">→</span>
          </a>
        </div>
        <figure className="project-figure">
          <div className="project-drawing">
            <div className="project-pump-art">
              <img src={pumpDrawing} width="1718" height="915"
                alt="Poglądowy rysunek pompy odśrodkowej. Błękitne punkty wskazują czujniki na silniku, sprzęgle, korpusie pompy i króćcu tłocznym." />
              <span className="project-sensor-position" data-point="motor" aria-hidden="true" />
              <span className="project-sensor-position" data-point="coupling" aria-hidden="true" />
              <span className="project-sensor-position" data-point="pump" aria-hidden="true" />
              <span className="project-sensor-position" data-point="discharge" aria-hidden="true" />
            </div>
          </div>
        </figure>
      </div>
      <nav className="project-cover-links" aria-label="Sekcje projektu">
        {projectSections.map(({ id, label }) => <a key={id} href={projectHref(id)}>{label}</a>)}
      </nav>
    </main>
  )
}

function DocumentView({ page }: { page: keyof typeof documents }) {
  const document = documents[page]
  const [nativePreview, setNativePreview] = useState(false)
  useEffect(() => {
    const wideScreen = window.matchMedia('(min-width: 55rem)')
    const sync = () => setNativePreview(wideScreen.matches && navigator.pdfViewerEnabled)
    sync()
    wideScreen.addEventListener('change', sync)
    return () => wideScreen.removeEventListener('change', sync)
  }, [])
  return (
    <main className="shell project-document">
      <div className="project-document-heading">
        <div>
          <h1>{document.title}</h1>
          <p>{document.description}</p>
        </div>
        <div className="project-document-actions">
          <a className="project-secondary" href={document.url} target="_blank" rel="noopener noreferrer">Otwórz PDF</a>
          <a className="project-action" href={document.url} download={document.filename}>Pobierz PDF</a>
        </div>
      </div>
      {nativePreview ? (
        <iframe className="project-pdf" title={`Podgląd PDF: ${document.title}`} src={`${document.url}#zoom=85&navpanes=0`} />
      ) : (
        <div className="project-pdf-pages" aria-label={`Podgląd PDF: ${document.title}`}>
          {Object.keys(pdfPreviews).filter((path) => path.startsWith(`./assets/pdf-preview/${page}-`)).sort().map((path, index) => (
            <img key={path} src={pdfPreviews[path]} alt={`${document.title} – strona ${index + 1}`}
              width={page === 'schemat' ? 1800 : 1273} height={page === 'schemat' ? 1273 : 1800}
              loading={index === 0 ? 'eager' : 'lazy'} decoding="async" />
          ))}
        </div>
      )}
    </main>
  )
}

export function App() {
  const [navigation, setNavigation] = useState(() => {
    const page = currentPage()
    return { page, simulatorVisited: page === 'symulacja' }
  })
  const previousPage = useRef(navigation.page)
  const page = navigation.page

  useEffect(() => {
    function syncPage() {
      const next = currentPage()
      setNavigation((previous) => previous.page === next ? previous : {
        page: next, simulatorVisited: previous.simulatorVisited || next === 'symulacja',
      })
    }
    window.addEventListener('hashchange', syncPage)
    return () => window.removeEventListener('hashchange', syncPage)
  }, [])

  useEffect(() => {
    const label = projectSections.find(({ id }) => id === page)?.label
    document.title = label ? `ICMS | ${label}` : 'ICMS | Industrial Condition Monitoring System'
    if (previousPage.current === page) return
    previousPage.current = page
    window.scrollTo(0, 0)
    const heading = document.querySelector<HTMLElement>('main:not([hidden]) h1')
    if (heading) {
      heading.tabIndex = -1
      heading.focus({ preventScroll: true })
    }
  }, [page])

  return (
    <>
      {page === 'symulacja' && <a className="skip-link" href="#main" onClick={(event) => {
        event.preventDefault()
        document.getElementById('main')?.focus()
      }}>Przejdź do pulpitu</a>}
      <header className="project-header" data-cover={page === 'start' || undefined}>
        <div className="shell project-header-inner">
          <a href={projectHref('start')} className="project-brand" aria-label="ICMS — strona główna">
            <strong>ICMS</strong>
          </a>
          {page !== 'start' && (
            <nav className="project-navigation" aria-label="Sekcje projektu">
              {projectSections.map(({ id, label }) => (
                <a key={id} href={projectHref(id)} aria-current={page === id ? 'page' : undefined}>{label}</a>
              ))}
            </nav>
          )}
        </div>
      </header>
      {page === 'start' && <Landing />}
      {(page === 'dokumentacja' || page === 'schemat') && <DocumentView key={page} page={page} />}
      {navigation.simulatorVisited && (
        <div hidden={page !== 'symulacja'}>
          <Simulator />
        </div>
      )}
    </>
  )
}
