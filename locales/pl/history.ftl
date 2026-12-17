history-tab = Historia i zdarzenia
history-description = Oś czasu przerw, zmian sieci, alertów i adnotacji oraz kalendarz dostępności.

## Strona (S17, ADR 022)

history-range = Zakres czasu
history-range-24h = 24 h
history-range-7d = 7 dni
history-range-30d = 30 dni
history-synthetic = To syntetyczny tydzień z bazy deweloperskiej: wygenerowane wartości, nie pomiary.
history-export = Eksportuj historię

## Kalendarz dostępności

history-calendar-title = Dostępność
history-calendar-monitor = Monitory w kalendarzu
history-calendar-all-monitors = Wszystkie monitory
history-calendar-summary = { $percent } % prób z odpowiedzią w { $hours } godzinach z pomiarami.
history-calendar-worst = Najgorszy dzień: { $day }, { $percent } %.
history-calendar-empty = W tym zakresie nic nie zmierzono.
history-calendar-no-data = Brak pomiarów (komputer był uśpiony albo { -app-name } nie działał)
history-calendar-tooltip = { $time }: { $percent } % z odpowiedzią ({ $failed } z { $measured } prób nieudanych)
history-calendar-hint = Każda komórka to jedna godzina; szare godziny nie mają pomiarów, co nie oznacza awarii.

## Oś czasu

history-timeline-title = Zdarzenia
history-timeline-empty = W tym zakresie nic się nie wydarzyło.
history-timeline-more = Nie pokazano { $count } starszych wpisów; wybierz krótszy zakres albo wyeksportuj oś czasu.
history-kind-alert = Alerty
history-kind-annotation = Notatki
history-kind-gap = Przerwy
history-kind-run = Diagnostyka
history-kind-public-ip = Adres publiczny
history-span = { $start } – { $end } ({ $duration })
history-duration-under-minute = poniżej minuty
history-duration-minutes = { $minutes } min
history-duration-hours = { $hours } h
history-duration-hours-minutes = { $hours } h { $minutes } min
history-alert-title = Alert: { $monitor }
history-alert-failures = Przekroczenia czasu i błędy powyżej { $threshold } % (najgorsza minuta: { $peak } %)
history-alert-latency-p50 = Mediana opóźnienia powyżej { $threshold } ms (najgorsza minuta: { $peak } ms)
history-alert-latency-p95 = 95. percentyl opóźnienia powyżej { $threshold } ms (najgorsza minuta: { $peak } ms)
history-alert-signal-p50 = Sygnał Wi-Fi poniżej { $threshold } dBm (najgorsza minuta: { $peak } dBm)
history-alert-open = trwa od { $duration }
history-alert-closed-rule = zakończony zmianą reguły
history-alert-closed-disabled = zakończony wyłączeniem monitora
history-alert-run = Przebieg diagnostyki nr { $id } uchwycił problem
history-gap-sleep = Komputer był uśpiony
history-gap-network-change = Zmieniła się sieć
history-gap-metered = Wstrzymano na połączeniu taryfowym
history-gap-paused = Monitorowanie wstrzymane
history-gap-offline = Brak sieci
history-gap-load = Trwał test prędkości
history-gap-not-running = { -app-name } nie działał
history-run-title = Pełna diagnostyka ({ $state })
history-run-running = trwa
history-run-finished = zakończona
history-run-interrupted = przerwana
history-public-ip-title = Zmienił się adres publiczny: { $previous } → { $address }

## Notatki

history-note-add = Dodaj notatkę
history-note-title = Notatka na osi czasu
history-note-text = Notatka
history-note-placeholder = Na przykład: restart routera, wizyta technika
history-note-start = Kiedy
history-note-end = Do
history-note-end-hint = Opcjonalnie, dla czegoś, co trwało.
history-note-end-invalid = Koniec nie może być przed początkiem.
history-note-save = Zapisz notatkę
history-note-cancel = Anuluj
history-note-edit = Zmień notatkę
history-note-delete = Usuń notatkę

## Menu eksportu

history-export-timeline-csv = Zdarzenia (CSV)
history-export-timeline-ndjson = Zdarzenia (NDJSON)
history-export-runs-csv = Przebiegi diagnostyki, lista (CSV)
history-export-runs-ndjson = Przebiegi diagnostyki z wynikami (NDJSON)
history-export-runs-json = Przebiegi diagnostyki z wynikami (JSON)
history-export-hours-csv = Agregaty godzinowe wszystkich monitorów (CSV)
history-export-samples-csv = Próbki wszystkich monitorów (CSV)
history-export-samples-ndjson = Próbki wszystkich monitorów (NDJSON)

## Opisy w eksportowanych plikach (tworzone w Rust)

history-export-alert-failures = Przekroczenia czasu i błędy powyżej { $threshold } % przez { $minutes } min (najgorsza minuta: { $peak } %)
history-export-alert-latency-p50 = Mediana opóźnienia powyżej { $threshold } ms przez { $minutes } min (najgorsza minuta: { $peak } ms)
history-export-alert-latency-p95 = 95. percentyl opóźnienia powyżej { $threshold } ms przez { $minutes } min (najgorsza minuta: { $peak } ms)
history-export-alert-signal-p50 = Sygnał Wi-Fi poniżej { $threshold } dBm przez { $minutes } min (najgorsza minuta: { $peak } dBm)
history-export-gap-sleep = Komputer był uśpiony
history-export-gap-network-change = Zmieniła się sieć
history-export-gap-metered = Wstrzymano na połączeniu taryfowym
history-export-gap-paused = Monitorowanie wstrzymane
history-export-gap-offline = Brak sieci
history-export-gap-not-running = { -app-name } nie działał
history-export-run = Diagnostyka ({ $state }): { $finding }
history-export-public-ip = Zmienił się adres publiczny: { $previous } → { $address }
