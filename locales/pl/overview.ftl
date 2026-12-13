overview-tab = Przegląd
overview-description = Ścieżka połączenia z kolorami odcinków, najważniejsze wskaźniki, ostatnie 24 godziny i zdarzenia.

## Nagłówek (S12, makieta 01)

overview-refresh = Odczytaj ponownie
# $name – nazwa nadana sieci przez użytkownika
overview-network-named = Sieć: „{ $name }”
overview-network-unnamed = Sieć: bez nazwy
overview-network-none = Brak sieci
overview-status-no-scan = Nie było jeszcze skanu
# $asn – numer AS (same cyfry)
overview-as = AS{ $asn }
overview-no-scan-title = Nie było jeszcze skanu
overview-no-scan-body = Ścieżkę, wskaźniki i wykres wypełnia skan. Uruchom go przyciskiem „Uruchom diagnostykę” poniżej; trwa 1–3 minuty.
# $time – data i godzina skanu
overview-source = Z ostatniego skanu, { $time }
overview-name-network = Nazwij tę sieć
overview-other-network = Ostatni skan był zrobiony w innej sieci. Uruchom skan, żeby zobaczyć wyniki dla tej.

## Wartości

overview-no-value = —
# $value – milisekundy
overview-ms = { NUMBER($value, maximumFractionDigits: 1) } ms
# $value – procent, od 0 do 100
overview-percent = { NUMBER($value, maximumFractionDigits: 1) }%
overview-health-ok = w porządku
overview-health-warning = możliwy problem
overview-health-problem = problem
overview-health-unknown = niezmierzone
overview-os-macos = macOS
overview-os-windows = Windows
overview-os-linux = Linux

## Ścieżka połączenia

overview-path-title = Ścieżka połączenia
overview-path-hint = z ostatniego skanu · kliknij element, aby zobaczyć szczegóły
overview-path-computer = Komputer
overview-path-connection = Połączenie
overview-path-router = Router
overview-path-isp = Dostawca
overview-path-internet = Internet
overview-path-dns = DNS
overview-path-not-measured = niezmierzone
overview-path-offline = Brak połączenia
overview-path-no-gateway = Brak bramy
# $count – próby, które silnik pomiarowy musiał przerwać, bo komputer się zawiesił
overview-path-stalls = { $count ->
    [0] bez przestojów pomiaru
    [one] { $count } przestój pomiaru
    [few] { $count } przestoje pomiaru
   *[other] { $count } przestojów pomiaru
}
# $count – błędy odbioru i wysyłania interfejsu
overview-path-errors = { $count ->
    [one] { $count } błąd
    [few] { $count } błędy
   *[other] { $count } błędów
}
# $count – pingowane cele w internecie
overview-path-targets = { $count ->
    [one] { $count } cel
    [few] { $count } cele
   *[other] { $count } celów
}
# $latency – mediana opóźnienia, $loss – utrata pakietów (obie już sformatowane)
overview-path-latency-loss = { $latency } · utrata { $loss }
# $latency – mediana opóźnienia, $timeouts – odsetek zapytań bez odpowiedzi (sformatowane)
overview-path-latency-timeouts = { $latency } · bez odpowiedzi { $timeouts }
overview-skip-no-gateway = brak bramy
overview-skip-local-network-blocked = zablokowane przez uprawnienie „Sieć lokalna”
overview-skip-no-dns-servers = brak serwerów DNS
overview-skip-not-reached = niezmierzone

## Najważniejsze wskaźniki

overview-kpi-latency = Opóźnienie do internetu
# $p95 – 95. percentyl, sformatowany
overview-kpi-latency-note = mediana · p95 { $p95 }
overview-kpi-loss = Utrata pakietów
# $lost, $sent – próby do internetu
overview-kpi-loss-note = utracone { $lost } z { $sent } prób
overview-kpi-jitter = Jitter
overview-kpi-jitter-note = zmienność opóźnienia
overview-kpi-dns = DNS
# $timeouts – odsetek zapytań bez odpowiedzi, sformatowany
overview-kpi-dns-note = mediana · bez odpowiedzi { $timeouts }
overview-kpi-availability = Dostępność 24 h
overview-kpi-availability-note = wymaga ciągłego monitorowania (w późniejszej wersji)

## Wykres

overview-chart-title = Opóźnienie i utrata
overview-chart-range = Zakres czasu
overview-range-scan = Ostatni skan
overview-range-1h = 1 h
overview-range-6h = 6 h
overview-range-24h = 24 h
overview-range-7d = 7 dni
overview-range-note = Dłuższe zakresy wymagają ciągłego monitorowania, które pojawi się w późniejszej wersji.
overview-chart-empty = Ostatni skan nie zmierzył opóźnienia.
overview-chart-gateway = brama
overview-chart-internet = internet (mediana celów)
overview-chart-dns = DNS
overview-chart-loss = utrata
overview-chart-latency-axis = ms
overview-chart-loss-axis = utrata %

## Zdarzenia

overview-events-title = Zdarzenia
overview-events-all = wszystkie skany →
overview-events-empty = Nie ma jeszcze żadnych zdarzeń.
# $result – główne ustalenie skanu albo to, jak się zakończył
overview-event-scan = Szybki skan: { $result }
overview-outcome-running = w toku
overview-outcome-completed = zakończony
overview-outcome-time-limit = przerwany po limicie czasu
overview-outcome-invalidated = sieć się zmieniła
overview-outcome-no-fingerprint = nie odczytano stanu sieci
overview-outcome-cancelled = zatrzymany
overview-outcome-interrupted = przerwany
overview-run-diagnostics = Uruchom diagnostykę
overview-scan-running = Trwa skan
