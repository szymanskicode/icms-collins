import { schematics } from '../assets/schematics'
import type { AssumptionId } from './assumptions'
import { machineConfigurations } from './machines'
import { technicalReferences, type ReferenceId } from './references'
import compatibilityAudit from './compatibilityAudit.json'

export type CompatibilityStatus = 'K0' | 'K1' | 'K2' | 'K3' | 'K4'
type AuditEntry = { status: CompatibilityStatus; evidence: string; remaining: string; refs: readonly ReferenceId[] }
const auditByModel = compatibilityAudit as Readonly<Partial<Record<string, AuditEntry>>>

export function compatibilityFinding(modelId: string) {
  return auditByModel[modelId]
}
export const compatibilityLabels: Record<CompatibilityStatus, string> = {
  K0: 'Zgodność nieustalona',
  K1: 'Wsparcie udokumentowane przez producenta',
  K2: 'Zgodność parametrów udokumentowana',
  K3: 'Zgodność warunkowa',
  K4: 'Niezgodność',
}

type DeviceCategory =
  | 'io-link-master' | 'io-link-sensor' | 'power-supply' | 'switch' | 'nat'
  | 'cable' | 'controller' | 'drive' | 'computer' | 'machine' | 'component'
  | 'protocol' | 'software'

interface Specification {
  description: string
  status: 'unverified' | 'design-assumption'
  documentation: string
  referenceIds: readonly ReferenceId[]
}

export interface DeviceModel {
  manufacturer: string | null
  model: string
  category: DeviceCategory
  shortDescription: string
  systemRole: string
  selectionReason: string
  specifications: readonly Specification[]
  compatibilityStatus: CompatibilityStatus
  assumptionIds: readonly AssumptionId[]
  referenceIds: readonly ReferenceId[]
  assetPath: string | null
  documentation: string
  productUrl?: string
}

const hardwareDoc = 'docs/HARDWARE_ARCHITECTURE.md'
const machineDoc = 'docs/MACHINE_MODELS.md'
const dataDoc = 'docs/DATA_ARCHITECTURE.md'
const networkDoc = 'docs/NETWORK_ARCHITECTURE.md'
const cncBaseline = machineConfigurations.M01.baseline.values
const pumpBaseline = machineConfigurations.M02.baseline.values
const compressorBaseline = machineConfigurations.M03.baseline.values

function hardware(
  manufacturer: string, model: string, category: DeviceCategory,
  shortDescription: string, systemRole: string, selectionReason: string,
  assumptionIds: readonly AssumptionId[], referenceIds: readonly ReferenceId[],
  specification: string, productReference?: ReferenceId,
): DeviceModel {
  return {
    manufacturer, model, category, shortDescription, systemRole, selectionReason,
    compatibilityStatus: 'K3', assumptionIds, referenceIds, assetPath: null,
    documentation: hardwareDoc,
    specifications: [{ description: specification, status: 'unverified', documentation: hardwareDoc, referenceIds }],
    productUrl: productReference && technicalReferences[productReference].url,
  }
}

function concept(
  model: string, category: DeviceCategory, shortDescription: string, systemRole: string,
  selectionReason: string, documentation: string,
  details: Partial<Pick<DeviceModel, 'assumptionIds' | 'referenceIds' | 'assetPath' | 'specifications' | 'compatibilityStatus'>> = {},
): DeviceModel {
  return {
    manufacturer: null, model, category, shortDescription, systemRole, selectionReason, documentation,
    compatibilityStatus: 'K0', assumptionIds: [], referenceIds: [], assetPath: null, specifications: [], ...details,
  }
}

const modelDefinitions = {
  BAV002N: hardware(
    'Balluff', 'BAV002N', 'io-link-master', 'Zestaw CMTK', 'Odbiera dane IO-Link i udostępnia je przez zintegrowany broker MQTT.',
    'Urządzenie wskazane w zadaniu rekrutacyjnym.', ['A001', 'A002', 'A003', 'A007', 'A022'],
    ['REF-E01-01', 'REF-E01-02', 'REF-E01-03', 'REF-E05-01', 'REF-E05-04'],
    'Cztery porty IO-Link według koncepcji. Zakres napięcia i wydajność prądowa wymagają potwierdzenia.',
    'REF-E01-01',
  ),
  BCM0001: hardware(
    'Balluff', 'BCM0001', 'io-link-sensor', 'Czujnik drgań i temperatury powierzchni', 'Monitoruje wybrane punkty mechaniczne.',
    'Kandydat do integracji z dedykowanym kreatorem CMTK.', ['A002', 'A003', 'A012', 'A022', 'A035'],
    ['REF-E02-01', 'REF-E05-04', 'REF-E05-05', 'REF-E06-05', 'REF-E06-06'],
    'Zakres temperatury, pasmo i dokładne pola procesu zależą od potwierdzenia wersji.',
    'REF-E02-01',
  ),
  BSP00PN: hardware(
    'Balluff', 'BSP00PN', 'io-link-sensor', 'Czujnik ciśnienia', 'Pomiar na tłoczeniu pompy.',
    'Planowany zakres obejmuje nominalne ciśnienie pompy.', ['A002', 'A003', 'A005', 'A012', 'A022'],
    ['REF-E02-02', 'REF-E03-05'], 'Zakładany zakres 0–10 bar.',
    'REF-E02-02',
  ),
  BSP00PP: hardware(
    'Balluff', 'BSP00PP', 'io-link-sensor', 'Czujnik ciśnienia', 'Pomiar na wylocie sprężarki.',
    'Planowany zakres obejmuje nominalne ciśnienie wylotowe.', ['A002', 'A003', 'A006', 'A012', 'A022'],
    ['REF-E02-03', 'REF-E03-05'], 'Zakładany zakres 0–20 bar.',
    'REF-E02-03',
  ),
  SM6000: hardware(
    'ifm', 'SM6000', 'io-link-sensor', 'Czujnik przepływu i temperatury', 'Pomiar w obiegu chłodziwa narzędzia CNC.',
    'Dobór do planowanego przepływu chłodziwa.', ['A002', 'A003', 'A004', 'A012', 'A022'],
    ['REF-E02-04', 'REF-E03-05', 'REF-E03-06'], 'Medium, zakres roboczy i przyłącze wymagają potwierdzenia.',
    'REF-E02-04',
  ),
  SM9000: hardware(
    'ifm', 'SM9000', 'io-link-sensor', 'Czujnik przepływu i temperatury', 'Pomiar w obiegu pompy.',
    'Dobór do planowanego przepływu pompy.', ['A002', 'A003', 'A005', 'A012', 'A022'],
    ['REF-E02-05', 'REF-E03-05', 'REF-E03-07'], 'Medium, zakres roboczy i przyłącze wymagają potwierdzenia.',
    'REF-E02-05',
  ),
  TA2447: hardware(
    'ifm', 'TA2447', 'io-link-sensor', 'Czujnik temperatury', 'Pomiar temperatury oleju sprężarki.',
    'Dobór do przewidywanej temperatury oleju.', ['A002', 'A003', 'A006', 'A012', 'A022'],
    ['REF-E02-06', 'REF-E03-05', 'REF-E03-08'], 'Zakres roboczy, olej i montaż wymagają potwierdzenia.',
    'REF-E02-06',
  ),
  BCC03RM: hardware(
    'Balluff', 'BCC03RM', 'cable', 'Przewód IO-Link', 'Łączy czujnik z portem BAV002N.',
    'Kandydat do połączenia złączy M8 i M12.', ['A012', 'A014'],
    ['REF-E03-03'], 'Długość 5 m i przypisanie styków wymagają potwierdzenia.',
    'REF-E03-03',
  ),
  BAE0111: hardware(
    'Balluff', 'BAE0111', 'power-supply', 'Zasilacz CMTK', 'Zasila BAV002N oraz jego czujniki w każdej celi.',
    'Kandydat wskazany w historycznej dokumentacji zestawu SET01YP.', ['A001', 'A007', 'A014'],
    ['REF-E03-01', 'REF-E03-02'], 'Nominalnie 24 V, 75 W według BOM. Nastawa i praca przy rozruchu wymagają potwierdzenia.',
    'REF-E03-02',
  ),
  'HDR-60-24': hardware(
    'Mean Well', 'HDR-60-24', 'power-supply', 'Zasilacz sieciowy', 'Zasila przełączniki i urządzenia NAT.',
    'Oddziela zasilanie infrastruktury sieciowej od CMTK.', ['A007', 'A013', 'A014'],
    ['REF-E03-04'], 'Nominalnie 24 V, 60 W według BOM. Jednoczesny rozruch wymaga potwierdzenia.',
  ),
  'EDS-405A': hardware(
    'MOXA', 'EDS-405A', 'switch', 'Przełącznik lokalny', 'Łączy urządzenia w jednej celi.',
    'Przewidziana liczba portów odpowiada układowi celi.', ['A008', 'A013', 'A014'],
    ['REF-E04-01'], 'Przydział portów według koncepcji sieci w projekcie.',
    'REF-E04-01',
  ),
  'EDS-408A': hardware(
    'MOXA', 'EDS-408A', 'switch', 'Centralny przełącznik OT', 'Łączy cele, serwer i dostęp serwisowy.',
    'Przewidziana liczba portów obejmuje połączenia centralne i rezerwę.', ['A008', 'A013', 'A014'],
    ['REF-E04-02'], 'Przydział portów według koncepcji sieci w projekcie.',
    'REF-E04-02',
  ),
  'NAT-102': hardware(
    'MOXA', 'NAT-102', 'nat', 'Urządzenie translacji adresów', 'Łączy jedną celę z siecią OT.',
    'Rozdziela cele korzystające z takich samych adresów wewnętrznych.', ['A008', 'A011', 'A016', 'A017', 'A020'],
    ['REF-E04-03', 'REF-E04-04'], 'Obsługa proponowanego routingu, PAT i ruchu powrotnego zależy od wersji i konfiguracji.',
    'REF-E04-03',
  ),
  'Ethernet Cat5e/6': concept('Ethernet Cat5e/6', 'cable', 'Przewód Ethernet', 'Łączy urządzenia w celach i w sieci OT.',
    'Kategoria przewidziana w BOM.', hardwareDoc, { compatibilityStatus: 'K3', assumptionIds: ['A014'] }),
  'CNC-existing': concept('Istniejący sterownik CNC', 'controller', 'Sterownik obrabiarki', 'Źródło danych sterownika M01.',
    'Koncepcja korzysta ze sterownika istniejącej maszyny.', hardwareDoc, { assumptionIds: ['A010', 'A021'] }),
  'S7-1200 1214C': hardware(
    'Siemens', 'S7-1200 1214C', 'controller', 'Referencyjny model PLC', 'Planowane źródło danych M02 i M03.',
    'Punkt odniesienia dla istniejącego sterownika o nieustalonym modelu.', ['A009', 'A016', 'A021'],
    ['REF-E04-07'], 'Rzeczywisty CPU, firmware, licencja i możliwość odczytu OPC UA wymagają potwierdzenia.',
  ),
  'G120 CU240E-2 PN': hardware(
    'Siemens', 'SINAMICS G120 CU240E-2 PN', 'drive', 'Referencyjny model napędu', 'Warunkowe dodatkowe źródło danych M02 i M03.',
    'Punkt odniesienia dla istniejącego napędu o nieustalonym modelu.', ['A008', 'A009', 'A021'],
    [], 'Warunkowe bezpośrednie połączenie. Wersja i dostępne zmienne wymagają potwierdzenia.',
  ),
  'diagnostic-server': { ...concept('Helix 401 (HX401)', 'computer', 'Serwer diagnostyczny', 'Normalizuje, analizuje i archiwizuje pomiary.',
    'Bezwentylatorowy komputer przemysłowy z Ethernetem dla wspólnej diagnostyki trzech cel.', hardwareDoc, {
      compatibilityStatus: 'K3', assumptionIds: ['A025', 'A026'],
      specifications: [{
        description: 'Wybrany wariant: Intel Core i3-1220PE (x86-64, 8 rdzeni), 16 GB DDR5 i SSD M.2 512 GB. Dobór zasilacza, próba obciążenia i retencja do potwierdzenia.',
        status: 'design-assumption', documentation: hardwareDoc, referenceIds: [],
      }],
    }), manufacturer: 'OnLogic' },
  'service-laptop': concept('Laptop serwisowy', 'computer', 'Stanowisko serwisowe', 'Dostęp serwisowy zależny od miejsca podłączenia.',
    'Przewidziany do kontroli połączeń w koncepcji OT.', networkDoc, { assumptionIds: ['A008', 'A019'] }),
  cnc: concept('Obrabiarka CNC', 'machine', 'Maszyna referencyjna M01', 'Przykład monitorowania wrzeciona i chłodziwa.',
    'Reprezentuje monitorowanie obróbki CNC.', machineDoc, {
      assumptionIds: ['A027', 'A028'], assetPath: schematics.M01,
      specifications: [{
        description: `Wrzeciono ${cncBaseline.spindleRatedPowerKw} kW, maksymalnie ${cncBaseline.maxSpindleSpeedRpm} obr./min.`,
        status: 'design-assumption', documentation: machineDoc, referenceIds: [],
      }],
    }),
  'centrifugal-pump': concept('Pompa odśrodkowa', 'machine', 'Maszyna referencyjna M02', 'Przykład monitorowania zespołu silnik–pompa.',
    'Łączy monitorowanie drgań z pomiarami procesu.', machineDoc, {
      assumptionIds: ['A027', 'A028'], assetPath: schematics.M02,
      specifications: [{
        description: `Punkt odniesienia ${pumpBaseline.speedRpm} obr./min, ${pumpBaseline.dischargePressureBar} bar i ${pumpBaseline.flowLitresPerMinute} l/min.`,
        status: 'design-assumption', documentation: machineDoc, referenceIds: [],
      }],
    }),
  'screw-compressor': concept('Sprężarka śrubowa', 'machine', 'Maszyna referencyjna M03', 'Przykład monitorowania sprężania i oleju.',
    'Łączy pomiary mechaniczne, pneumatyczne i cieplne.', machineDoc, {
      assumptionIds: ['A027', 'A028'], assetPath: schematics.M03,
      specifications: [{
        description: `Moc ${compressorBaseline.ratedPowerKw} kW, ciśnienie odniesienia ${compressorBaseline.outletPressureBar} bar i temperatura oleju ${compressorBaseline.oilTemperatureC}°C.`,
        status: 'design-assumption', documentation: machineDoc, referenceIds: [],
      }],
    }),
  spindle: concept('Wrzeciono', 'component', 'Zespół wrzeciona', 'Punkty przedniego i tylnego łożyskowania.',
    'Dwa punkty pomiaru lokalnych drgań i temperatury.', machineDoc),
  'coolant-circuit': concept('Obieg chłodziwa', 'component', 'Obieg narzędzia i procesu', 'Punkt pomiaru przepływu i temperatury chłodziwa.',
    'Umożliwia obserwację dopływu chłodziwa do procesu.', machineDoc, { assumptionIds: ['A004'] }),
  'coolant-pump': concept('Pompa chłodziwa', 'component', 'Pompa obiegu narzędzia', 'Wymusza przepływ chłodziwa.',
    'Uwzględniona w scenariuszu awarii obiegu chłodziwa.', machineDoc),
  motor: concept('Silnik', 'component', 'Silnik elektryczny', 'Napędza pompę lub moduł śrubowy.',
    'Punkt pomiaru drgań i temperatury powierzchni.', machineDoc),
  'pump-stage': concept('Zespół pompy', 'component', 'Część hydrauliczna pompy', 'Punkt pomiaru drgań i temperatury pompy.',
    'Umożliwia obserwację lokalnych zmian poza silnikiem.', machineDoc),
  'pump-discharge': concept('Tłoczenie pompy', 'component', 'Tor tłoczny', 'Punkt pomiaru ciśnienia.',
    'Obserwacja warunków hydraulicznych na tłoczeniu.', machineDoc, { assumptionIds: ['A005'] }),
  'pump-fluid-circuit': concept('Obieg pompy', 'component', 'Obieg medium pompy', 'Punkt pomiaru przepływu i temperatury medium.',
    'Obserwacja wydajności hydraulicznej pompy.', machineDoc, { assumptionIds: ['A005'] }),
  'screw-module': concept('Moduł śrubowy', 'component', 'Zespół sprężający', 'Punkt pomiaru drgań i temperatury.',
    'Umożliwia obserwację lokalnych zmian poza silnikiem.', machineDoc),
  'air-outlet': concept('Wylot sprężarki', 'component', 'Tor sprężonego powietrza', 'Punkt pomiaru ciśnienia wylotowego.',
    'Obserwacja warunków procesu pneumatycznego.', machineDoc, { assumptionIds: ['A006'] }),
  'oil-circuit': concept('Obieg oleju', 'component', 'Układ olejowy sprężarki', 'Punkt pomiaru temperatury oleju.',
    'Obserwacja warunków cieplnych układu.', machineDoc, { assumptionIds: ['A006'] }),
  cooler: concept('Chłodnica', 'component', 'Zespół chłodzenia sprężarki', 'Odprowadza ciepło z układu.',
    'Uwzględniona w scenariuszu zabrudzenia chłodnicy.', machineDoc),
  fan: concept('Wentylator', 'component', 'Wentylator układu chłodzenia', 'Zapewnia przepływ powietrza przez chłodnicę.',
    'Uwzględniony w scenariuszu awarii wentylatora.', machineDoc),
  'IO-Link': concept('IO-Link', 'protocol', 'Interfejs czujnik–master', 'Dostarcza dane procesowe z czujników.',
    'Interfejs przewidziany dla czujników i BAV002N.', dataDoc, { compatibilityStatus: 'K3', assumptionIds: ['A003', 'A012', 'A022'], referenceIds: ['REF-E05-04', 'REF-E03-05'] }),
  MQTT: concept('MQTT', 'protocol', 'Transport publikacja–subskrypcja', 'Dostarcza dane z trzech brokerów BAV do Node-RED.',
    'Koncepcja wykorzystuje broker zintegrowany z każdym BAV.', dataDoc, { compatibilityStatus: 'K3', assumptionIds: ['A011', 'A016'], referenceIds: ['REF-E05-01', 'REF-E05-02', 'REF-E05-03', 'REF-E05-09'] }),
  'OPC UA': concept('OPC UA', 'protocol', 'Interfejs danych sterowników', 'Umożliwia planowany odczyt danych PLC/CNC.',
    'Uzupełnia pomiary czujników o dane sterownika.', dataDoc, { compatibilityStatus: 'K3', assumptionIds: ['A009', 'A010', 'A016', 'A021'], referenceIds: ['REF-E04-07', 'REF-E05-06', 'REF-E05-07', 'REF-E05-10'] }),
  NTP: concept('NTP', 'protocol', 'Synchronizacja czasu', 'Wspiera porównywanie znaczników czasu źródeł.',
    'Jedno źródło czasu jest założeniem projektu.', networkDoc, { compatibilityStatus: 'K3', assumptionIds: ['A018', 'A024'], referenceIds: ['REF-E05-08'] }),
  TLS: concept('TLS', 'protocol', 'Zabezpieczenie połączeń', 'Uwierzytelnia końce połączeń i szyfruje transport.',
    'Koncepcja uwzględnia certyfikaty i translację adresów.', networkDoc, { compatibilityStatus: 'K3', assumptionIds: ['A011', 'A016'] }),
  WebSocket: concept('WebSocket', 'protocol', 'Kanał aktualizacji', 'Planowany transport bieżącej telemetrii z serwera do klienta.',
    'Uzupełnia interfejs REST.', dataDoc, { assumptionIds: ['A026'] }),
  REST: concept('REST', 'software', 'Interfejs API', 'Udostępnia zasoby diagnostyczne i historyczne.',
    'Rozdziela zapytania od kanału bieżących aktualizacji.', dataDoc, { assumptionIds: ['A026'] }),
  CMTK: concept('CMTK', 'software', 'Oprogramowanie zestawu Balluff', 'Konfiguruje porty i transport pomiarów BAV.',
    'Wersja 1.6 służy jako odniesienie dokumentacyjne.', dataDoc, { compatibilityStatus: 'K3', assumptionIds: ['A003', 'A022'], referenceIds: ['REF-E01-03', 'REF-E05-04'] }),
  'Node-RED': concept('Node-RED', 'software', 'Orkiestracja przepływów', 'Zbiera i normalizuje dane MQTT oraz OPC UA.',
    'Obsługuje rozdzielenie połączeń i rozpoznawanie źródła.', dataDoc, { compatibilityStatus: 'K3', assumptionIds: ['A026'], referenceIds: ['REF-E05-09', 'REF-E05-10'] }),
  InfluxDB: concept('InfluxDB OSS 2.x', 'software', 'Baza szeregów czasowych', 'Przechowuje planowaną historię pomiarów.',
    'Wspiera rozważaną retencję i agregację danych.', dataDoc, { compatibilityStatus: 'K3', assumptionIds: ['A025', 'A026'], referenceIds: ['REF-E05-11', 'REF-E05-12', 'REF-E05-13'] }),
  React: concept('React', 'software', 'Warstwa aplikacji przeglądarkowej', 'Prezentuje dane demonstratora i służy do obsługi jego UI.',
    'Biblioteka przewidziana dla samodzielnej aplikacji demonstracyjnej.', dataDoc),
} satisfies Record<string, DeviceModel>

export type DeviceModelId = keyof typeof modelDefinitions

export const deviceModels = Object.fromEntries(
  Object.entries(modelDefinitions).map(([id, model]) => {
    const audit = compatibilityFinding(id)
    if (!audit) return [id, { id, ...model }]
    return [id, {
      id, ...model, compatibilityStatus: audit.status,
      referenceIds: [...new Set([...audit.refs, ...model.referenceIds])],
    }]
  }),
) as { readonly [Id in DeviceModelId]: DeviceModel & { id: Id } }
