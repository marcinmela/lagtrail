permissions-location-not-determined-macos = Pokazać nazwę sieci Wi-Fi?
    .body = macOS pokazuje nazwę sieci (SSID) i punkt dostępowy (BSSID) tylko aplikacjom z dostępem do lokalizacji. { -app-name } nie korzysta z Twojej lokalizacji; potrzebuje tego tylko do odczytu połączenia Wi-Fi. Po kliknięciu przycisku macOS zapyta Cię jeden raz.
    .action = Dalej

permissions-location-denied-macos = Nazwa sieci Wi-Fi jest ukryta
    .body = { -app-name } nie ma dostępu do lokalizacji, więc macOS ukrywa nazwę sieci i punkt dostępowy. Siła sygnału, szum i kanał są nadal mierzone. Aby je pokazać, włącz { -app-name } w Ustawieniach systemowych → Prywatność i ochrona → Usługi lokalizacji.
    .action = Otwórz ustawienia usług lokalizacji

permissions-location-services-off-macos = Usługi lokalizacji są wyłączone
    .body = Usługi lokalizacji są wyłączone dla całego Maca, więc macOS ukrywa nazwę sieci Wi-Fi i punkt dostępowy przed wszystkimi aplikacjami. Siła sygnału, szum i kanał są nadal mierzone. Aby je pokazać, włącz usługi lokalizacji w Ustawieniach systemowych → Prywatność i ochrona i zezwól aplikacji { -app-name }.
    .action = Otwórz ustawienia usług lokalizacji

permissions-location-unavailable-cli = Nazwa sieci niedostępna w wierszu poleceń
    .body = W macOS narzędzie wiersza poleceń nie może dostać własnego dostępu do lokalizacji, więc nazwa sieci Wi-Fi i punkt dostępowy pozostają ukryte. Sygnał, szum i kanał są widoczne. Aby zobaczyć nazwę sieci, użyj aplikacji { -app-name }.

permissions-location-denied-windows = Szczegóły Wi-Fi są ukryte
    .body = Windows udostępnia nazwę sieci Wi-Fi i punkt dostępowy tylko aplikacjom z dostępem do lokalizacji. { -app-name } nie korzysta z Twojej lokalizacji. Aby je pokazać, włącz „Usługi lokalizacji” i „Zezwalaj aplikacjom klasycznym na dostęp do lokalizacji” w Ustawieniach → Prywatność i zabezpieczenia → Lokalizacja.
    .action = Otwórz ustawienia lokalizacji

permissions-wifi-limited = Wi-Fi: tryb ograniczony
    .body = Bez nazwy sieci i punktu dostępowego { -app-name } nie odróżni sieci od siebie ani nie wykryje przełączania między punktami dostępowymi. Sygnał, szum i kanał są mierzone normalnie, a żaden test nie jest z tego powodu oznaczany jako nieudany.

permissions-local-network-blocked = macOS blokuje dostęp do sieci lokalnej
    .body = macOS nie pozwala aplikacji { -app-name } wysyłać ruchu do urządzeń w sieci lokalnej; może to dotyczyć także routera. Test, który nie udał się z tego powodu, nie oznacza, że urządzenie nie działa: inne aplikacje nadal mogą się z nim łączyć. Takie testy są oznaczone jako zablokowane, dopóki nie zezwolisz na dostęp. Włącz { -app-name } w Ustawieniach systemowych → Prywatność i ochrona → Sieć lokalna.
    .action = Otwórz ustawienia sieci lokalnej

permissions-local-network-inconclusive = Nie udało się sprawdzić dostępu do sieci lokalnej
    .body = { -app-name } nie może ustalić, czy macOS pozwala jej łączyć się z siecią lokalną. Wyniki testów są pokazywane normalnie, ale jeśli testy routera lub innych urządzeń w sieci lokalnej się nie udają, sprawdź, czy { -app-name } jest włączona w Ustawieniach systemowych → Prywatność i ochrona → Sieć lokalna.
    .action = Otwórz ustawienia sieci lokalnej

permissions-test-blocked = Zablokowane przez uprawnienie systemowe
    .body = Ten test nie został uruchomiony, bo zablokował go system operacyjny. To nie jest usterka sieci.

## Stany na ekranie „Stan uprawnień” (S11)

permissions-state-granted = Dozwolone
permissions-state-denied = Zablokowane
permissions-state-not-determined = Jeszcze nie zdecydowano
permissions-state-restricted = Ograniczone przez zasady
permissions-state-service-disabled = Wyłączone w całym systemie
permissions-state-not-required = Niepotrzebne w tym systemie
permissions-state-unknown = Nieznany

permissions-icmp-denied-linux = Ping wymaga ustawienia systemowego
    .body = Linux pozwala wysyłać ping bez uprawnień administratora tylko niektórym grupom użytkowników (ustawienie net.ipv4.ping_group_range). Dopóki nie obejmuje ono Twojej grupy, { -app-name } mierzy za pomocą TCP i UDP.
