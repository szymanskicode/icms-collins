# ICMS — przygotowanie wdrożenia na Vercel

Demonstrator jest aplikacją statyczną Vite. Przeglądarka uruchamia lokalny model symulacji i diagnostyki. Zmiany sprawdzamy na localhost i wysyłamy na `main`. Vercel wdraża tę gałąź automatycznie.

## Podgląd na localhost

Po zainstalowaniu zależności poleceniem `npm ci --include=dev` uruchom:

```powershell
npm run dev -- --host localhost --port 5173 --strictPort
```

Otwórz [http://localhost:5173/](http://localhost:5173/).

## Kompilacja i paczka

W katalogu głównym projektu, przy Node.js 24.x, wykonaj:

```powershell
npm ci --include=dev
npm run build
npm run preview -- --host 127.0.0.1 --port 4175 --strictPort
```

Otwórz `http://127.0.0.1:4175/`. Po zatrzymaniu podglądu możesz odtworzyć ZIP poleceniami PowerShell:

```powershell
New-Item -ItemType Directory -Force artifacts | Out-Null
Compress-Archive -Path 'dist/*' -DestinationPath 'artifacts/icms-0.1.0-static.zip' -Force
Get-FileHash -Algorithm SHA256 'artifacts/icms-0.1.0-static.zip'
```

Paczka zawiera wynik kompilacji do lokalnego podglądu. Rozpakuj ją tak, aby w głównym katalogu serwera HTTP znalazły się `index.html` i katalog `assets`. Serwuj ją pod ścieżką `/`, zgodnie z bazową ścieżką zasobów Vite. Vercel buduje projekt z plików źródłowych pobranych z GitHuba.

## Pierwsze wdrożenie z GitHuba

1. Utwórz na GitHubie puste repozytorium, z pominięciem generatora README, licencji i `.gitignore`. Wybierz widoczność repozytorium zgodnie z tym, komu chcesz udostępnić kod. [Import kodu lokalnego na GitHub](https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github?platform=windows)
2. W PowerShellu przejdź do katalogu projektu i utwórz pierwszy commit. Po `git status --short` sprawdź, czy lista zawiera źródła, dokumentację, pliki konfiguracyjne i `package-lock.json`. Pliki generowane i pliki `.env*` są pomijane przez `.gitignore`.

   ```powershell
   Set-Location 'D:\ICMS_COLLINS'
   git init -b main
   git add .
   git status --short
   git commit -m "Initial ICMS demonstrator"
   git remote add origin https://github.com/TWOJ-LOGIN/TWOJE-REPO.git
   git push -u origin main
   ```

3. W Vercel wybierz **Add New → Project**, połącz konto GitHub i zaimportuj repozytorium. Użyj głównego katalogu projektu i Node.js 24.x. Plik [vercel.json](../vercel.json) ustawia preset Vite, instalację z lockfile, polecenie kompilacji i katalog wyjściowy `dist`. Pole zmiennych środowiskowych pozostaw puste. Sprawdź, czy `main` jest śledzoną gałęzią Production. Przycisk **Deploy** uruchomi pierwsze wdrożenie. [Integracja GitHub z Vercel](https://vercel.com/docs/git/vercel-for-github) · [Konfiguracja kompilacji](https://vercel.com/docs/builds/configure-a-build) · [Wersje Node.js](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)
4. Po zakończeniu kompilacji otwórz adres wdrożenia. Sprawdź start pulpitu, aktywację i reset alarmu na M02, przełączanie trybów, otwarcie lokalnego dokumentu z karty urządzenia i widok przy 360 px. [Raport odbioru 7I](ACCEPTANCE_7I.md)

## Kolejne zmiany na main

Sprawdź zmianę na localhost. Następnie zapisz ją w commicie na `main` i wykonaj `git push origin main`. Każdy push uruchamia wdrożenie produkcyjne. Po udanej kompilacji ten sam adres Vercel pokazuje nową wersję demonstratora. [Wdrożenia z gałęzi Git](https://vercel.com/docs/git)

Katalog `docs` jest potrzebny podczas kompilacji, ponieważ Vite dołącza dokumenty dla kart urządzeń. Zrzuty z raportu 7I powstają lokalnie w `test-results/` po uruchomieniu `npm run test:browser`.

Oznaczenia pomiarów syntetycznych, warunkowej zgodności oraz niezweryfikowanych referencji obowiązują również po publikacji. [Rejestr źródeł](TECHNICAL_REFERENCES.md) · [Audyt zgodności](HARDWARE_COMPATIBILITY.md)

## Sprawdzenie lokalne z 1 grudnia 2026 r.

- Instalacja z lockfile i kompilacja w osobnym katalogu przeszły na Node.js 24.19.0 z lokalną pamięcią podręczną npm. Przeszły także lintowanie, sprawdzenie typów, 77 testów Vitest i 16 testów Playwright.
- Sprawdzono kompletność i zgodność dziesięciu plików ZIP z `dist`. W Chrome uruchomiono bezpośrednio rozpakowaną paczkę na statycznym serwerze HTTP. Przy 360 px potwierdzono alarm i reset M02, przełączanie trybów, dostępność dokumentu z karty oraz brak błędów konsoli i przewijania poziomego.
- Lokalny plik [icms-0.1.0-static.zip](../artifacts/icms-0.1.0-static.zip) ma 121 448 bajtów. Suma SHA-256 tej paczki to `3ead87eededeb065ff3e1d69e169064c7c62f919fc39d7377b16c769556d5983`.
- Pierwsza kompilacja w środowisku Vercel i sprawdzenie adresu wdrożenia nastąpią po połączeniu repozytorium GitHub.
