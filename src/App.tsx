import { useEffect, useRef, useState } from 'react'
import icmsIcon from './assets/icms.svg'
import pumpDrawing from './assets/pump.svg'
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
  { id: 'dokumentacja', label: documents.dokumentacja.label },
  { id: 'schemat', label: documents.schemat.label },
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
      <div className="project-intro">
        <p className="project-overline">Projekt inżynierski · diagnostyka maszyn</p>
        <h1>Industrial Condition<br />Monitoring System</h1>
        <p className="project-lead">Projekt systemu monitorowania kondycji maszyn z wykorzystaniem Balluff BAV002N.</p>
        <p className="project-summary">ICMS pokazuje, jak połączyć pomiary z czujników IO-Link z danymi sterowników, aby rozpoznać odchylenia i przedstawić technikowi podstawę alarmu. Symulator pozwala zmieniać zużycie podzespołów i obserwować reakcję układu na syntetycznych pomiarach.</p>
        <p className="project-author">Autor projektu <strong>szymanskicode</strong></p>
        <a className="project-action" href={projectHref('dokumentacja')}>Przeglądaj projekt</a>
      </div>
      <figure className="project-figure">
        <div className="project-drawing"><img src={pumpDrawing} alt="Poglądowy schemat pompy odśrodkowej z silnikiem i przewodami procesowymi" /></div>
        <figcaption>Pompa odśrodkowa · schemat poglądowy</figcaption>
        <ul className="project-metrics" aria-label="Zakres projektu">
          <li><strong>3</strong><span>maszyny</span></li>
          <li><strong>11</strong><span>czujników</span></li>
          <li><strong>2</strong><span>ścieżki danych</span></li>
        </ul>
      </figure>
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
        <iframe className="project-pdf" title={`Podgląd PDF: ${document.title}`} src={document.url} />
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
      <header className="project-header">
        <div className="shell project-header-inner">
          <a href={projectHref('start')} className="project-brand" aria-label="ICMS — strona główna">
            <img src={icmsIcon} alt="" width="34" height="34" />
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
