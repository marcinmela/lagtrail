reports-tab = Raporty
reports-description = Raport dla operatora, paczki dowodów i import paczki od innej osoby.

## Zakładka

reports-open = Raport dla operatora
reports-source = Raport o
reports-source-none = Na razie nie ma o czym raportować
reports-source-experiments = Eksperymenty
reports-source-runs = Pojedyncze skany
reports-source-other = Przykład
reports-source-experiment = { $name } · { $date }
reports-source-run = { $date } · { $finding }
reports-source-demo = Demo: przykładowe dane
reports-language = Język raportu
reports-anonymize-title = Anonimizuj
reports-anonymize-local = Adresy lokalne
reports-anonymize-mac = Adresy MAC
reports-anonymize-ssid = Nazwy sieci Wi-Fi (SSID)
reports-anonymize-public = Adres publiczny
reports-anonymize-hint = Operator potrzebuje adresu publicznego, żeby znaleźć Twoje łącze. Ukryj go tylko wtedy, gdy raport trafia do kogoś innego.
reports-raw-data = Dodaj zmierzone wartości (załącznik oraz surowe dane w paczce)
reports-copy-text = Kopiuj tekst raportu
reports-copied = Skopiowano. Wklej go na czacie z obsługą klienta albo w formularzu zgłoszenia.
reports-copy-failed = Nie udało się skopiować. Zapisz raport jako Markdown i skopiuj z pliku.
reports-save-title = Zapisz
reports-save-pdf = PDF
reports-save-html = HTML
reports-save-markdown = Markdown
reports-save-bundle = Eksportuj dowody (.zip)
reports-bundle-hint = Paczka zawiera raport we wszystkich formatach, manifest i, jeśli wybrano, surowe dane, zanonimizowane tak samo.
reports-saved = Zapisano jako { $name }.
reports-import = Otwórz paczkę…
reports-imported-title = Paczka od innej osoby (tylko do odczytu)
reports-imported-body = Utworzona w { $app } { $version }, { $date }. Jest wyświetlana bez zmian i nie trafia do Twoich danych.
reports-imported-anonymized = Zanonimizowano: { $classes }.
reports-imported-not-anonymized = Bez anonimizacji.
reports-imported-ignored = { $count ->
    [one] Pominięto jeden nieoczekiwany plik w paczce.
    [few] Pominięto { $count } nieoczekiwane pliki w paczce.
   *[other] Pominięto { $count } nieoczekiwanych plików w paczce.
}
reports-imported-close = Zamknij paczkę
reports-empty-title = Na razie nie ma o czym raportować
reports-empty-body = Najpierw uruchom skan w Diagnostyce albo eksperyment w Porównaniach. Demo pokazuje raport z przykładowych danych.
reports-demo-show = Pokaż demo
reports-loading = Tworzenie raportu

## Błędy tej zakładki

reports-error-not-found = Ten skan lub eksperyment już nie istnieje.
reports-error-empty = Eksperyment nie ma jeszcze uruchomień.
reports-error-pdf-failed = Nie udało się utworzyć PDF. Zapisz raport jako HTML.
reports-error-write-failed = Nie udało się zapisać pliku.
reports-error-read-failed = Nie udało się odczytać pliku.
reports-error-bundle-invalid = To nie jest paczka dowodów { -app-name }.
reports-error-bundle-newer = Paczkę utworzyła nowsza wersja { -app-name }. Zaktualizuj aplikację, żeby ją otworzyć.
reports-error-bundle-corrupt = Paczka jest uszkodzona: brakuje pliku albo został zmieniony.
reports-error-bundle-too-large = Paczka jest za duża, żeby ją otworzyć.

## Dokument raportu (DESIGN §13). Opisuje obserwacje i prośby, nigdy nie oskarża.

reports-doc-title = Raport o połączeniu z internetem
reports-doc-subtitle = Eksperyment „{ $name }” · { $date } · czasy w strefie { $offset }
reports-doc-subtitle-run = Jedno uruchomienie testów · { $date } · czasy w strefie { $offset }
reports-doc-anonymized = Wartości w nawiasach, np. [local-1] lub [mac-1], zastępują adresy i nazwy, które identyfikują tę sieć. Ta sama wartość ma w całym raporcie to samo zastępstwo.
reports-doc-footer = Utworzono w { -app-name } { $version }, { $date }.
reports-doc-section-summary = Podsumowanie
reports-doc-section-technical = Podsumowanie techniczne
reports-doc-section-environment = Środowisko
reports-doc-section-evidence = Dowody
reports-doc-section-experiment = Eksperymenty
reports-doc-section-timeline = Przebieg zdarzeń
reports-doc-section-requests = Prośby
reports-doc-section-appendix = Załącznik: zmierzone wartości
reports-doc-summary-runs = { $count ->
    [one] { -app-name } przetestował to połączenie z internetem raz, { $from }.
   *[other] { -app-name } przetestował to połączenie z internetem { $count } razy, od { $from } do { $to }.
}
reports-doc-summary-fault = Główny znaleziony problem: { $finding } (poziom pewności: { $level }). { $count ->
    [one] Widać go w tym uruchomieniu.
   *[other] Widać go w { $faults } z { $count } uruchomień.
}
reports-doc-summary-no-fault = Żadne uruchomienie nie wykazało problemu z połączeniem.
reports-doc-summary-experiments = Zmieniano jedną rzecz naraz, żeby zawęzić przyczynę:
reports-doc-summary-cleared = W najnowszym uruchomieniu w tej sieci ({ $run }, { $date }) problemu już nie było.
reports-doc-field-suite = Zestaw testów
reports-doc-suite-quick-scan = Szybki skan (te same testy w każdym uruchomieniu)
reports-doc-field-run = Analizowane uruchomienie
reports-doc-field-main-finding = Główne ustalenie
reports-doc-field-suspects = Możliwe miejsca problemu
reports-doc-field-cleared = Wykluczone
reports-doc-technical-location = Gdzie leży problem:
reports-doc-technical-why = Dlaczego tak sądzimy:
reports-doc-field-connection = Jak podłączony jest komputer
reports-doc-field-wifi-network = sieć Wi-Fi
reports-doc-field-provider = Operator (AS)
reports-doc-field-public-address = Adres publiczny
reports-doc-field-gateway = Router (brama)
reports-doc-field-first-hop = Pierwszy węzeł operatora
reports-doc-field-dns = Serwery DNS
reports-doc-field-vpn = VPN
reports-doc-vpn-full = włączony, dla całego ruchu
reports-doc-vpn-split = włączony, tylko dla części ruchu
reports-doc-vpn-none = wyłączony
reports-doc-vpn-unknown = nieznany
reports-doc-field-period = Problem zaobserwowano
reports-doc-period = od { $from } do { $to } (uruchomienia { $runs })
reports-doc-period-none = nie zaobserwowano
reports-doc-evidence-intro = Ustalenia z uruchomienia { $run } ({ $date }), każde z poziomem pewności: pewne, mocne, poszlakowe albo niemożliwe do ustalenia z tego komputera.
reports-doc-evidence-none = Żadne uruchomienie nie dało użytecznych pomiarów.
reports-doc-evidence-notes = Zaobserwowane, ale niebędące usterkami:
reports-doc-experiment-intro = Ten sam zestaw testów uruchomiono { $count } razy, za każdym razem po jednej zmianie.
reports-doc-row-change = Zmiana przed uruchomieniem
reports-doc-row-network = Sieć
reports-doc-network-home = ta sieć
reports-doc-matrix-note = — oznacza: nie zmierzono.
reports-doc-col-run = Uruchomienie
reports-doc-col-time = Czas
reports-doc-col-change = Zmiana przed nim
reports-doc-col-network = Sieć
reports-doc-col-result = Wynik
reports-doc-timeline-tried = Już sprawdzono:
reports-doc-requests-intro = To obserwacje od strony klienta. Nie widzimy, co dzieje się w Państwa sieci, dlatego prosimy o sprawdzenie:
reports-request-flow-dependent-loss = łączy zagregowanych (LAG, ECMP) i ścieżek z równoważeniem obciążenia w stronę tego klienta: część połączeń, rozróżnianych po adresach i portach, jest zawsze odrzucana, a pozostałe zawsze działają.
reports-request-router-or-isp = sesji klienta, NAT lub CGNAT oraz ścieżki dostępowej: straty zaczynają się za komputerem klienta, a przed szerszym internetem.
reports-request-random-loss = jakości łącza dostępowego: pakiety giną losowo, przy każdym rodzaju połączenia.
reports-request-loss-at-hop = routera, na którym zaczynają się straty, we wskazanym wyżej węźle.
reports-request-internet-unreachable = połączenia klienta: router odpowiada, ale internet nie.
reports-request-traffic-restricted = czy ruch na niektóre porty lub protokoły jest u tego klienta filtrowany.
reports-request-dns = serwerów DNS przydzielonych temu klientowi: zapytania do nich nie dochodzą albo odpowiada na nie coś innego.
reports-request-generic = połączenia tego klienta w podanych wyżej godzinach.
reports-request-local = na razie niczego: dowody wskazują na stronę klienta przed routerem. Raport jest do Państwa wiadomości.
reports-request-no-fault = na razie niczego: testy nie wykazały usterki. Raport jest do Państwa wiadomości.
reports-request-session = logów sesji klienta i NAT sprzed restartu routera: restart odnowił sesję u Państwa, a usterka zniknęła w tym samym momencie.
reports-doc-appendix-intro = Wszystkie zmierzone wartości, osobno dla każdego uruchomienia. Surowe pomiary są w paczce dowodów (data/runs.ndjson).
reports-doc-appendix-no-data = Uruchomienie się nie zakończyło: niczego nie zmierzono.

## „Kopiuj tekst raportu”: krótka wersja do czatu z obsługą klienta

reports-ticket-title = Problem z połączeniem z internetem
reports-ticket-problem = Problem: { $finding } (poziom pewności: { $level }). { $count ->
    [one] Widoczny w teście z { $from }.
   *[other] Widoczny w { $faults } z { $count } testów od { $from } do { $to }.
}
reports-ticket-no-problem = { $count ->
    [one] Test z { $from } nie wykazał usterki.
    [few] { $count } testy od { $from } do { $to } nie wykazały usterki.
   *[other] { $count } testów od { $from } do { $to } nie wykazało usterki.
}
reports-ticket-evidence = Dowody:
reports-ticket-connection = Połączenie: { $provider }, adres publiczny { $address }.
reports-ticket-tried = Już sprawdzono:
reports-ticket-request = Proszę o sprawdzenie:
reports-ticket-footer = W załączniku pełny raport z pomiarami. { -app-name } { $version }, { $date }.
