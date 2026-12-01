import { assumptionDetails } from '../../domain/assumptions'
import { compatibilityFinding, type DeviceModel, type DeviceModelId } from '../../domain/deviceModels'

const serviceChecks: Partial<Record<DeviceModelId, readonly string[]>> = {
  'IO-Link': [
    'Dopasować plik IODD do rewizji czujnika i sprawdzić przypisanie pinów czujnika, przewodu i portu BAV002N.',
    'W CMTK sprawdzić, czy każdy port udostępnia wymagane wartości, jednostki i status poprawności.',
  ],
  MQTT: [
    'Sprawdzić trzy osobne sesje Node-RED z brokerami BAV przez TCP 8883, z weryfikacją certyfikatów TLS i właściwymi uprawnieniami.',
    'Potwierdzić, że próbki są rozpoznawane po brokerze celi i porcie IO-Link oraz zachowują czas źródła i status jakości.',
  ],
  'OPC UA': [
    'Potwierdzić model, firmware i licencję PLC lub CNC oraz dostępność właściwego endpointu po przejściu przez NAT.',
    'Sprawdzić, czy konto z uprawnieniami tylko do odczytu widzi wymagane zmienne, ich typy i jednostki.',
  ],
  NTP: [
    'Wyznaczyć źródło czasu w sieci OT i potwierdzić jego osiągalność z urządzeń, które mają się z nim synchronizować.',
    'Porównać znaczniki czasu z BAV, sterowników i serwera oraz ustalić dopuszczalną różnicę do analizy trendów.',
  ],
  TLS: [
    'Sprawdzić zaufanie do certyfikatów i zgodność identyfikatora w certyfikacie z adresem lub nazwą używaną przez klienta po translacji NAT.',
    'Ustalić sposób odnowienia certyfikatów i sprawdzić odrzucanie połączeń z niezaufanym lub wygasłym certyfikatem.',
  ],
  CMTK: [
    'Potwierdzić wersję CMTK na BAV002N i możliwość importu IODD dla rzeczywistych rewizji czujników.',
    'Sprawdzić, czy konfiguracja portów udostępnia wszystkie pola wymagane przez diagnostykę w znormalizowanych jednostkach.',
  ],
  'Node-RED': [
    'Ustalić wersje Node-RED i modułu OPC UA oraz sprawdzić równoczesny odbiór MQTT z trzech cel i odczyt danych ze sterowników.',
    'Sprawdzić rozpoznawanie źródła, przeliczanie jednostek, obsługę znaczników czasu i ponowny odbiór po przerwie w połączeniu.',
  ],
  InfluxDB: [
    'Ustalić okresy przechowywania próbek i agregatów oraz sprawdzić, czy SSD 512 GB zapewnia zapas przy docelowej liczbie kanałów i częstotliwości zapisu.',
    'Sprawdzić jednoczesny zapis i odczyt trendów oraz zachowanie po upływie ustawionego okresu retencji.',
  ],
}

export function compatibilityChecks(model: DeviceModel & { id: DeviceModelId }): readonly string[] {
  const audit = compatibilityFinding(model.id)
  if (audit) return [audit.remaining]
  return serviceChecks[model.id] ?? model.assumptionIds.map((id) => assumptionDetails[id])
}
