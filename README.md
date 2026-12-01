# Industrial Condition Monitoring System (ICMS)
Recruitment concept: design a machine diagnostics system based on Balluff BAV002N. Three independent reference machines, eleven IO-Link sensors, supplemental PLC data. React + TypeScript + Vite standalone simulator. Polish UI; English technical identifiers. No association with manufacturers or employer implied. The project includes the handoff specification, the phase 7A dashboard scaffold and the phase 7B domain catalog. Open AGENTS.md first. Start with docs/IMPLEMENTATION_PLAN.md and docs/CODEX_PROMPTS.md. Sources collected from conversation are candidates pending revalidation; see TECHNICAL_REFERENCES.md. No actual plant information or hardware tests available.

## Phase 7A dashboard scaffold

Use Node.js 22.13+ (22.x) or 24.x with npm. Run `npm ci` and `npm run dev` for the local browser app. Run `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` for verification.

- `src/components` contains the dashboard views. `src/store/dashboard.ts` holds presentation state. The pump is selected on first load, following the M02-first roadmap. Network and Information modes start off and toggle independently.
- `src/domain`, `src/simulation`, `src/communication` and `src/diagnostics` reserve the domain, physical model, delivery and diagnostic boundaries. The diagnostic engine will use delivered normalized measurements. The dashboard currently displays explicit missing states.
- `src/assets` contains original schematic SVG placeholders drawn for phase 7A. They depict the three machine categories and have no manufacturer imagery or precise geometry.
- Compatibility and source verification and full dashboard interactions remain in the later phases listed in the implementation plan.

## Etap 7B — modele i katalog

- `src/domain/telemetry.ts` definiuje kontrakt dostarczonego pomiaru, jakość, typy źródeł i aliasy kanałów. `src/domain/machines.ts` opisuje trzy maszyny, ich syntetyczne wartości bazowe, usterki oraz planowane kanały CNC/PLC.
- `src/domain/deviceModels.ts` i `src/domain/deviceInstances.ts` przechowują modele, instalacje referencyjne i rejestr logicznych źródeł pomiarów. Każdy czujnik ma własny identyfikator źródła i przypisanie do lokalnego mastera. Wspólna infrastruktura OT ma identyfikatory z prefiksem `OT:` oraz `machineId: null`.
- BOM obejmuje 14 przewodów Ethernet i jeden serwisowy. Przypisano 13 stałych odcinków wynikających z opisu topologii. Czternasta pozycja pozostaje rezerwą bez przypisanej trasy, a przewód serwisowy ma zmienne miejsce podłączenia. Bezpośrednie źródła referencyjnych napędów M02 i M03 są opcjonalne i oczekują na potwierdzenie kanałów.
- Modele mają status K3 (zgodność warunkowa) lub K0 (zgodność nieustalona). Urządzenia oczekują na grafiki z potwierdzonym pochodzeniem. Trzy maszyny korzystają ze schematów poglądowych z etapu 7A.
- `src/domain/references.ts` zachowuje wszystkie wpisy z [rejestru technicznego](docs/TECHNICAL_REFERENCES.md) jako niezweryfikowane. Otwarte kwestie obejmują wersje BAV i BCM, zasilanie i rozruch, IODD i mapowanie procesowe, dobór czujników do medium i montażu, modele i licencje CNC/PLC/napędów, routing NAT/PAT i certyfikaty. Szczegóły zawierają [audyt zgodności](docs/HARDWARE_COMPATIBILITY.md) i [rejestr założeń](docs/PROJECT_ASSUMPTIONS.md).

## Etap 7C — symulacja

Panel usterek steruje wybraną maszyną. Przełączenie widoku zachowuje ustawienia pozostałych maszyn. Zegar uruchamia się wraz z aplikacją i można go wstrzymać z nagłówka. Reset dotyczy usterek, a temperatury wracają do swoich celów w kolejnych krokach.

`src/simulation/engine.ts` udostępnia deterministyczne kroki, niezależne tryby pracy maszyn, zmianę usterek oraz bieżące próbki i historię przez `getLatest` i `getHistory`. Dostarczenie próbek jest lokalne. Opis założeń i współczynników znajduje się w [dokumentacji silnika](docs/SIMULATION_ENGINE.md).

## Etap 7D — diagnostyka

`src/diagnostics/engine.ts` przyjmuje znormalizowane próbki z kontraktu 7B i czas wspólnego zegara demonstratora. `evaluate(nowMs, delivered)` zwraca osobne wyniki dla M01–M03. Wywołanie bez nowych próbek przelicza ich wiek. Wynik zawiera jakość i kompletność danych, stan pracy, progi i alarmy z dowodami, trendy, hipotezy oraz wskaźnik kondycji. Szczegóły progów i założeń opisano w [regułach diagnostycznych](docs/DIAGNOSTIC_RULES.md).

## Etap 7E — pulpit

Pulpit ocenia próbki wszystkich trzech maszyn co sekundę czasu symulacji. Wybór maszyny zmienia widok. Pauza wstrzymuje dostarczanie próbek i zegar diagnostyki. Kafle pomiarowe pokazują wartości i progi w postaci tekstowej, a szczegóły kanału zawierają statyczny wykres z ostatnich 60 s. Historia rejestruje do 20 widocznych aktywacji ostrzeżeń i alarmów na maszynę w bieżącej sesji i jest zachowywana po resecie usterek.

`npm run test:browser` buduje aplikację i uruchamia testy Playwright w lokalnie zainstalowanym Chrome. Podgląd produkcyjny nasłuchuje na `127.0.0.1:4175`, a testy układu zapisują zrzuty w `test-results/`.

## Etap 7F — schematy, wskaźniki i trendy

Schematy M01–M03 w `src/assets` są autorskimi ilustracjami poglądowymi rozwiniętymi z zasobów 7A. Tempo obrotu symbolu na schemacie zależy od dostarczonych obrotów i ma charakter poglądowy. Widok jawnie informuje o braku odczytu obrotów.

Wskaźniki SVG pokazują skalę, jednostkę, nominalny punkt demonstracyjny, jeśli został określony, i granice z reguł 7D. Wykorzystują dotychczasowe prowizoryczne zakresy wejściowe temperatury powierzchni i ciśnienia. Pozostałe granice wskazówek są skalami prezentacji modeli demonstracyjnych. Przekroczenie skali zachowuje wartość liczbową i ma własne oznaczenie. Kolor bieżącego pasma zależy od próbki, a informacja o aktywnym alarmie pochodzi z diagnostyki z uwzględnieniem czasu przekroczenia i histerezy. Skale obrotów pozostają informacyjne.

Wskazówka i liczba płynnie zmieniają się przez 350 ms między kolejnymi poprawnymi odczytami. Wskaźnik przyjmuje nową wartość od razu po przerwie, przy ograniczonym ruchu i poza widokiem. Miniwykresy i wykres szczegółowy obejmują ostatnie 60 s. Próbki niepoprawne i przerwy dłuższe niż 1,5 s rozdzielają odcinki wykresu. Dla drgań RMS miniwykres porównuje dostępne osie z tym samym czasem próbki.

## Etap 7G — diagnostyka sieci

Przycisk „Diagnostyka sieci” otwiera model topologii i narzędzia serwisowe. Wybór celi w sekcji awarii steruje zakresem awarii i napraw. Eksplorator MQTT ma własny wybór brokera i portu. Naprawa przywraca dostarczanie przy kolejnym poprawnym kroku, a wyłączenie trybu przywraca wszystkie drożne ścieżki. Ustawienia usterek fizycznych oraz odebrane odczyty i alarmy pozostają w tej samej sesji.

Zachowanie ścieżek i założenia są opisane w [architekturze sieci](docs/NETWORK_ARCHITECTURE.md) i [kontrakcie danych](docs/DATA_ARCHITECTURE.md). Wszystkie kontrole operują wyłącznie na lokalnym modelu demonstracyjnym.

## Etap 7H — tryb informacyjny

Przycisk „Tryb informacyjny” udostępnia karty urządzeń widocznych na schemacie i w aktualnie otwartej topologii. Najazd i fokus otwierają podgląd. Kliknięcie, dotknięcie lub naciśnięcie Enter przypina kartę. Escape, przycisk zamknięcia lub kliknięcie poza kartą kończą podgląd. Po przypięciu klawiaturą fokus przechodzi do karty. Wyłączenie trybu lub ukrycie panelu zawierającego wybrane urządzenie zamyka jego kartę.

Zawartość pochodzi z katalogu urządzeń i rejestru źródeł. Dokumentacja projektu jest dołączona do kompilacji jako pliki Markdown. Karty zachowują statusy zgodności i źródeł, a parametry referencyjnych maszyn są oznaczone jako założenia projektowe. Wyświetlanie kart jest niezależne od zegara, usterek i transportu telemetrii.

## Etap 7I — odbiór demonstratora

Wyniki ośmiu scenariuszy, dowody z testów, zrzuty i granice weryfikacji są w [raporcie odbioru 7I](docs/ACCEPTANCE_7I.md).

## Etap 7J — przygotowanie publikacji

Zmiany sprawdzamy na localhost, a push na `main` aktualizuje demonstrator na Vercel po udanej kompilacji. Pierwsze połączenie z GitHubem i ustawienia projektu opisuje [instrukcja wdrożenia na Vercel](docs/DEPLOYMENT_VERCEL.md).
