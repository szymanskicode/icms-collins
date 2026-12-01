/** Identifiers from docs/PROJECT_ASSUMPTIONS.md. All entries remain open. */
export type AssumptionId = `A0${'01' | '02' | '03' | '04' | '05' | '06' | '07' | '08' | '09'
  | '10' | '11' | '12' | '13' | '14' | '15' | '16' | '17' | '18' | '19'
  | '20' | '21' | '22' | '23' | '24' | '25' | '26' | '27' | '28' | '29'
  | '30' | '31' | '32' | '33' | '34' | '35'}`

export const assumptionDetails: Record<AssumptionId, string> = {
  A001: 'Ustalić rewizję BAV i nastawę zasilania.',
  A002: 'Potwierdzić napięcie na portach czujników.',
  A003: 'Dobrać plik IODD do urządzenia i wersji firmware.',
  A004: 'Sprawdzić przewodność chłodziwa i zakres przepływu.',
  A005: 'Potwierdzić medium pompy i przyłącze.',
  A006: 'Sprawdzić zgodność materiałową z olejem lub sprężonym powietrzem.',
  A007: 'Sprawdzić obciążenie i rozruch zasilacza.',
  A008: 'Potwierdzić firmware i zasady dostępu w OT.',
  A009: 'Ustalić interfejs odczytu PLC lub napędu.',
  A010: 'Ustalić interfejs odczytu CNC.',
  A011: 'Sprawdzić uwierzytelnienie MQTT, TLS i działanie przez NAT.',
  A012: 'Porównać pinout czujnika, przewodu i mastera.',
  A013: 'Sprawdzić równoczesny rozruch urządzeń sieciowych.',
  A014: 'Ustalić warunki montażu, temperaturę i długości przewodów.',
  A015: 'Potwierdzić, że monitoring nie ingeruje w sterowanie maszyny.',
  A016: 'Sprawdzić certyfikat TLS i endpoint OPC UA po translacji adresów.',
  A017: 'Potwierdzić separację cel i unikalne adresy WAN.',
  A018: 'Ustalić wspólne źródło czasu.',
  A019: 'Potwierdzić izolację sieci OT.',
  A020: 'Sprawdzić reguły zapory i ruch powrotny.',
  A021: 'Potwierdzić zmienne OPC UA i uprawnienia odczytu.',
  A022: 'Potwierdzić pola danych procesowych czujników.',
  A023: 'Ustalić rzeczywiste odstępy próbkowania.',
  A024: 'Sprawdzić zgodność znaczników czasu między źródłami.',
  A025: 'Sprawdzić obciążenie serwera i retencję danych.',
  A026: 'Ustalić wersje oprogramowania i przeprowadzić próbę integracji.',
  A027: 'Ustalić faktyczny model i wyposażenie maszyny.',
  A028: 'Dobrać wartości bazowe na podstawie pomiarów rzeczywistej maszyny.',
  A029: 'Skalibrować progi dla punktu pomiarowego.',
  A030: 'Potwierdzić porównywalne warunki pracy dla trendów.',
  A031: 'Sprawdzić kompletność pomiarów wymaganych przez diagnostykę.',
  A032: 'Zweryfikować hipotezę diagnostyczną podczas przeglądu maszyny.',
  A033: 'Sprawdzić przydatność wskaźnika kondycji dla maszyny.',
  A034: 'Potwierdzić granice funkcji monitoringu w instalacji.',
  A035: 'Sprawdzić rewizję BCM oraz dostępne dane procesowe.',
}
