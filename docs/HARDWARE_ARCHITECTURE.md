# Hardware reference BOM
| Model | Quantity | Purpose |
|---|---:|---|
| Balluff BAV002N | 3 | CMTK, four IO-Link ports each |
| BCM0001 | 6 | vibration and surface temperature |
| BSP00PN | 1 | pump discharge pressure, intended 0–10 bar |
| BSP00PP | 1 | compressor outlet pressure, intended 0–20 bar |
| ifm SM6000 | 1 | CNC coolant flow and temperature |
| ifm SM9000 | 1 | pump flow and temperature |
| ifm TA2447 | 1 | compressor oil temperature |
| BCC03RM | 11 | M8/M12 IO-Link cables, 5 m candidate |
| BAE0111 | 3 | BAV and sensors, nominal 24 V 75 W |
| HDR-60-24 | 4 | network, nominal 24 V 60 W |
| MOXA EDS-405A | 3 | local switches |
| MOXA NAT-102 | 3 | cell NAT |
| MOXA EDS-408A | 1 | central OT switch |
| Ethernet Cat5e/6 | 14 + 1 service | excludes optional direct drive links |
| OnLogic Helix 401 (HX401) | 1 | central diagnostics server, Core i3-1220PE, 16 GB DDR5, 512 GB M.2 SSD |

Existing PLC/CNC and drive, not new purchases. Reference S7-1200 1214C and SINAMICS G120 CU240E-2 PN only for pump/compressor, exact existing hardware unknown. Separate supplies: each cell one BAE0111 for CMTK and one HDR for local switch+NAT; fourth HDR for core switch. 230 VAC protections, DC protections, grounding, mounting and process adapters subject to installation engineering. Do not depict functional diagram as electrical installation drawing.
Ports M01 P1 front spindle BCM, P2 rear BCM, P3 SM6000, P4 spare. M02 P1 motor BCM, P2 pump BCM, P3 BSP00PN, P4 SM9000. M03 P1 motor BCM, P2 screw BCM, P3 BSP00PP, P4 TA2447. 11/12 ports used.

## Serwer diagnostyczny

OnLogic Helix 401 (HX401) wybrano jako referencyjny komputer przemysłowy dla trzech cel. Wariant projektowy obejmuje Intel Core i3-1220PE (x86-64, 8 rdzeni: 4 P i 4 E), 16 GB DDR5 i SSD M.2 512 GB. Procesor spełnia założenie co najmniej czterech rdzeni, a chłodzenie pasywne i dwa porty Gigabit Ethernet odpowiadają przewidzianej instalacji w szafie. Do EDS-408A podłączony jest jeden port Ethernet serwera, z adresem 10.10.10.100.

Producent podaje temperaturę pracy 0–50°C i wejście 19–24 V DC przez gniazdo zasilania lub 12–24 V DC przez opcjonalne złącze zaciskowe. Zasilacz serwera należy dobrać osobno według rekomendacji producenta dla zamawianej konfiguracji. Status K3 obejmuje potwierdzenie wariantu SSD i zasilacza, próbę obciążenia i retencji danych (A025) oraz sprawdzenie integracji oprogramowania (A026).

Źródła parametrów: [OnLogic – HX401](https://www.onlogic.com/eu/store/hx401/), [instrukcja HX401](https://support.onlogic.com/product-documentation/industrial-products/helix-hx400-series/hx401) i [Intel – Core i3-1220PE](https://www.intel.com/content/www/us/en/products/sku/227852/intel-core-i31220pe-processor-12m-cache-up-to-4-20-ghz/specifications.html).
