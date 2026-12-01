# Audyt zgodności sprzętu ICMS

Audyt dokumentacyjny z 1 grudnia 2026 r. obejmuje wszystkie 19 pozycji BOM, w tym wyposażenie istniejące i serwisowe. W 10 pozycjach potwierdzono co najmniej jedną funkcję, relację lub parametr na poziomie K1 lub K2, w tym przewód BCC03RM dla 6 z 11 połączeń. Próby na docelowych urządzeniach pozostają otwarte. Zakres każdej oceny wynika z kolumny „Ustalenie”.

| Kod | Znaczenie |
|---|---|
| K0 | Zgodność nieustalona z powodu braku danych wejściowych. |
| K1 | Producent wprost dokumentuje funkcję, połączenie lub zestaw. |
| K2 | Udokumentowany parametr odpowiada wymaganiu projektu w ocenianym zakresie. |
| K3 | Dobór warunkowy. Konkretny warunek wymaga sprawdzenia. |
| K4 | Udokumentowana niezgodność z wymaganiem. |

## Ocena pozycji BOM

| Pozycja | Ocena | Ustalenie | Do sprawdzenia | Dowód |
|---|---|---|---|---|
| BAV002N | K1 | Balluff wymienia BAV002N w zestawie SET01YP. CMTK 1.6 dokumentuje odbiór IO-Link i broker MQTT z TLS na TCP 8883. | Potwierdzić rewizję, ustawienie zasilania, firmware i dostępność urządzenia. | [REF-E03-01](TECHNICAL_REFERENCES.md), [REF-E05-01](TECHNICAL_REFERENCES.md) |
| BCM0001 | K1 | Kreator CMTK 1.6 wprost obsługuje BCM0001. | Potwierdzić rewizję, montaż i udostępniane pola RMS oraz temperatury. | [REF-E03-01](TECHNICAL_REFERENCES.md), [REF-E05-05](TECHNICAL_REFERENCES.md) |
| BSP00PN | K2 | Zakres 0–10 bar obejmuje punkt pracy 4 bar i progi M02. Interfejs IO-Link 1.1, zasilanie 18–30 V DC. | Sprawdzić medium, przyłącze G 1/4, IODD i mapowanie ciśnienia w CMTK. | [REF-E02-02](TECHNICAL_REFERENCES.md) |
| BSP00PP | K2 | Zakres 0–20 bar obejmuje punkt pracy 8 bar i progi M03. Interfejs IO-Link 1.1, zasilanie 18–30 V DC. | Sprawdzić warunki na wylocie, przyłącze G 1/4, IODD i mapowanie ciśnienia w CMTK. | [REF-E02-03](TECHNICAL_REFERENCES.md) |
| SM6000 | K3 | Zakres ifm 0,1–25 l/min obejmuje 12 l/min. Czujnik udostępnia przepływ i temperaturę przez IO-Link. | Ustalić przewodność i skład chłodziwa, przyłącze oraz sprawdzić IODD i pola procesowe. | [Karta ifm SM6000](https://media.ifm.com/dam/8444924b-7af3-453a-9a67-2825bc397287/Original/SM6000-03_EN-GB.pdf) |
| SM9000 | K3 | Zakres ifm 5–300 l/min obejmuje 120 l/min. Czujnik ma IO-Link i przyłącze G 2. | Potwierdzić przewodność medium, dopasowanie przyłącza i mapowanie przepływu oraz temperatury. | [Karta ifm SM9000](https://media.ifm.com/dam/fd15f377-8bf8-4993-bca9-9fa425b219c2/Original/SM9000-01_EN-GB.pdf) |
| TA2447 | K3 | Zakres ifm −50…150°C obejmuje 85°C. Czujnik obsługuje IO-Link. | Potwierdzić zgodność materiałową z olejem, głębokość zanurzenia i odczyt temperatury z właściwego IODD. | [Karta ifm TA2447](https://media.ifm.com/dam/385e65ab-4fa0-41d0-bf56-1d2c38f7cecb/Original/TA2447-00_EN-GB.pdf) |
| BCC03RM | K1 dla BCM, K3 dla BSP i ifm | Balluff wymienia przewód M12–M8 w zestawie SET01YP z BAV002N i BCM0001. K1 dotyczy tej pary. | Dla BSP i ifm porównać pinout obu końców z dokumentacją konkretnego modelu. Potwierdzić trasę i długość przewodu. | [REF-E03-01](TECHNICAL_REFERENCES.md) |
| BAE0111 | K1 | Balluff wymienia BAE0111 razem z BAV002N w zestawie SET01YP. K1 dotyczy doboru tej pary. | Ustalić nastawę napięcia dla rewizji BAV oraz sprawdzić bilans prądowy i rozruch celi. | [REF-E03-01](TECHNICAL_REFERENCES.md) |
| HDR-60-24 | K2 | 24 V DC / 2,5 A. Przy 24 V dokumentacja podaje łącznie 0,386 A dla lokalnego EDS-405A i NAT-102 oraz 0,30 A dla centralnego EDS-408A w wariancie miedzianym. | Sprawdzić równoczesny rozruch, temperaturę montażu i zabezpieczenia DC. | [REF-E03-04](TECHNICAL_REFERENCES.md), [REF-E04-03](TECHNICAL_REFERENCES.md), [Instrukcja Moxa, s. 17](https://www.moxa.com/getmedia/1a38350f-0097-4cb0-a6ba-3c60ab83aa28/moxa-eds-405a-eds-408a-series-qig-v12.pdf#page=17) |
| EDS-405A | K2 | Pięć portów miedzianych 10/100 Mb/s i zasilanie 24 V DC spełniają założenia lokalnej celi. | Potwierdzić wariant miedziany, firmware i konfigurację portów. | [REF-E04-01](TECHNICAL_REFERENCES.md) |
| NAT-102 | K1 | Moxa dokumentuje przekierowanie portów z WAN do LAN, przewidziane dla obu ścieżek danych ICMS. | Sprawdzić ruch powrotny, certyfikaty i endpoint OPC UA dla docelowych reguł. | [REF-E04-03](TECHNICAL_REFERENCES.md), [REF-E04-04](TECHNICAL_REFERENCES.md) |
| EDS-408A | K2 | Osiem portów miedzianych 10/100 Mb/s mieści pięć planowanych przyłączy. Producent podaje zasilanie 24 V DC. | Potwierdzić wariant miedziany, firmware oraz ustawienia portów. | [REF-E04-02](TECHNICAL_REFERENCES.md) |
| Ethernet Cat5e/6 | K3 | Projekt określa kategorię i trasy stałych połączeń Ethernet. | Dobrać kabel do tras, zakłóceń, ekranowania oraz długości. | Założenie projektu |
| OnLogic Helix 401 (HX401) | K3 | HX401 daje wariant x86-64 z ośmioma rdzeniami; zaplanowano 16 GB DDR5 i SSD M.2 512 GB. | Potwierdzić wariant SSD i zasilacza, obciążenie, retencję oraz integrację oprogramowania. | [Dobór HX401](HARDWARE_ARCHITECTURE.md#serwer-diagnostyczny) |
| Sterownik CNC M01 | K0 | Projekt przewiduje odczyt z istniejącego sterownika CNC. | Ustalić model i firmware, dostępny interfejs, licencję i listę zmiennych. | Założenie projektu |
| S7-1200 1214C | K3 | Siemens dokumentuje serwer OPC UA od firmware V4.4, domyślny TCP 4840 i licencję S7-1200 basic dla referencyjnego CPU 1214C. | Potwierdzić faktyczne CPU i firmware, licencję OPC UA oraz udostępnione zmienne i uprawnienia. | [Siemens V4.4, s. 934](https://cache.industry.siemens.com/dl/files/940/109772940/att_1002391/v1/s71200_system_manual_en-US_en-US.pdf#page=934), [Siemens V4.7, s. 737](https://cache.industry.siemens.com/dl/files/302/109977302/att_1307432/v1/s71200_system_manual_en-US.pdf#page=737) |
| G120 CU240E-2 PN | K3 | Bezpośredni odczyt napędu jest opcjonalny. | Potwierdzić jednostkę sterującą, firmware, dostępne dane i sposób odczytu przez PLC lub bezpośrednio. | Założenie projektu |
| Laptop serwisowy | K0 | Projekt określa rolę stanowiska serwisowego. | Dobrać komputer z Ethernetem i zatwierdzone narzędzia oraz ustalić uprawnienia i miejsce podłączenia. | Założenie projektu |

## Zapisy wcześniejszego audytu

K0 unknown; K1 explicitly documented manufacturer support; K2 documented parameters align; K3 conditional; K4 incompatible. None equals physical validation. Previous conversation asserted BCM/BAV dedicated support, BAE original SET01YP kit, BCC03RM pin continuity and IO-Link class A; revalidate sources before calling them K1/K2 in deliverable. Third-party sensors require matching IODD XML, actual process field mapping, pinout and supply check. BAV manual voltage discrepancy (20–30 product page vs 22.5/25.5–30 manual language claims) unresolved; BAE0111 preferred, exact voltage setting conditional. Prior estimated operating currents CNC 295 mA, pump 380 mA, compressor 280 mA (BAV 180 mA, each BCM 10 mA, BSP 30 mA, SM6000 95 mA, SM9000 150 mA, TA2447 50 mA); these are conversation estimates not independently reverified in this handoff. HDR loads local 9.554 W, central 7.2 W estimated; simultaneous inrush unverified. IO-Link per port 500 mA claimed; check exact hardware and aggregate current. BAV discontinued/successor BNI00L2 candidate; task still requires BAV. Confirm conductive coolant and water, flow range, wetted materials, connections, pressure, temperature and mounting. No generic claim that all third-party IO-Link devices work. BCM bandwidth and contact temperature differ across historical/current sheets; use conservative 0–70°C for simulation, validate range and sensor clipping. Full XML IODDs and firmware not obtained. See assumptions and source register.