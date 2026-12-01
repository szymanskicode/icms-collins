# ICMS — przypisania portów dla arkusza topologii

Arkusz 1 przedstawia koncepcję instalacji. Oznaczenia czujników i masterów są wspólne z katalogiem demonstratora. Adresacja, dobór i możliwości sprzętu mają status referencyjny. [Arkusz topologii](ICMS_TOPOLOGIA_A3.drawio) · [Architektura sprzętowa](HARDWARE_ARCHITECTURE.md) · [Architektura sieci](NETWORK_ARCHITECTURE.md)

## Porty IO-Link

| Maszyna | Port BAV002N | Identyfikator czujnika | Model | Punkt i pomiar |
|---|---|---|---|---|
| M01 · CNC | P1 | `M01:sensor-p1` | Balluff BCM0001 | Przód wrzeciona · drgania RMS i temperatura powierzchni |
| M01 · CNC | P2 | `M01:sensor-p2` | Balluff BCM0001 | Tył wrzeciona · drgania RMS i temperatura powierzchni |
| M01 · CNC | P3 | `M01:sensor-p3` | ifm SM6000 | Obieg chłodziwa · przepływ i temperatura |
| M01 · CNC | P4 | — | Rezerwa | Wolny port |
| M02 · Pompa | P1 | `M02:sensor-p1` | Balluff BCM0001 | Silnik pompy · drgania RMS i temperatura powierzchni |
| M02 · Pompa | P2 | `M02:sensor-p2` | Balluff BCM0001 | Korpus pompy · drgania RMS i temperatura powierzchni |
| M02 · Pompa | P3 | `M02:sensor-p3` | Balluff BSP00PN | Tłoczenie pompy · ciśnienie |
| M02 · Pompa | P4 | `M02:sensor-p4` | ifm SM9000 | Obieg pompy · przepływ i temperatura |
| M03 · Sprężarka | P1 | `M03:sensor-p1` | Balluff BCM0001 | Silnik sprężarki · drgania RMS i temperatura powierzchni |
| M03 · Sprężarka | P2 | `M03:sensor-p2` | Balluff BCM0001 | Moduł śrubowy · drgania RMS i temperatura powierzchni |
| M03 · Sprężarka | P3 | `M03:sensor-p3` | Balluff BSP00PP | Wylot sprężarki · ciśnienie |
| M03 · Sprężarka | P4 | `M03:sensor-p4` | ifm TA2447 | Obieg oleju · temperatura oleju |

Razem trzy mastery `M01:cmtk`, `M02:cmtk` i `M03:cmtk`, 11 czujników i 11 przewodów IO-Link BCC03RM. Dobór materiałów, instalacji, IODD i mapowania pól procesowych wymaga potwierdzenia. [Modele maszyn](MACHINE_MODELS.md) · [Audyt zgodności](HARDWARE_COMPATIBILITY.md)

## Porty przełączników Ethernet

| Przełącznik | Port | Połączenie lub przeznaczenie |
|---|---|---|
| EDS-405A w każdej celi | 1 | LAN2 BAV002N |
| EDS-405A w każdej celi | 2 | Sterownik CNC lub PLC |
| EDS-405A w każdej celi | 3 | Opcjonalne połączenie napędu, zależnie od wyposażenia |
| EDS-405A w każdej celi | 4 | Strona LAN urządzenia NAT-102 |
| EDS-405A w każdej celi | 5 | Serwis lub rezerwa |
| EDS-408A w sieci OT | 1–3 | Strony WAN NAT dla M01, M02 i M03, w tej kolejności |
| EDS-408A w sieci OT | 4 | Serwer diagnostyczny |
| EDS-408A w sieci OT | 5 | Laptop serwisowy |
| EDS-408A w sieci OT | 6–8 | Rezerwa |

Arkusz pokazuje 13 stałych odcinków Ethernet. BOM przewiduje 14 przewodów Ethernet oraz jeden przewód serwisowy. Jeden z 14 pozostaje rezerwą. Opcjonalne połączenia napędów wymagają oddzielnego potwierdzenia.

## Zasilanie i serwis

- W każdej celi BAE0111 zasila BAV002N z czujnikami, a HDR-60-24 zasila lokalny przełącznik i NAT. Czwarty HDR-60-24 zasila centralny przełącznik OT. Arkusz przedstawia podział blokowy. Nastawy, obciążenie i rozruch są do potwierdzenia.
- Bezpośredni serwis BAV korzysta z LAN1 i adresacji referencyjnej (192.168.10.1/24). Stała ścieżka MQTT korzysta z LAN2 i NAT. MQTT oraz OPC UA zostaną rozpisane osobno na arkuszu 2.
