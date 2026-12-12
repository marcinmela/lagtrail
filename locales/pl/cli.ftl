# Wersja wiersza poleceń (mynetdiag-cli).

cli-usage =
    Użycie: mynetdiag <polecenie> [opcje]

    Polecenia:
      local    Pokaż połączenie lokalne: interfejsy, trasy, DNS, proxy, VPN, liczniki i uprawnienia.

    Opcje polecenia „local”:
      --json           Wypisz JSON zamiast tekstu.
      --watch          Działaj dalej i zgłaszaj zmiany sieci na bieżąco. Ctrl+C kończy.
      --no-lan-check   Pomiń sprawdzanie uprawnienia „Sieć lokalna” w macOS, które wysyła kilka pakietów w sieci lokalnej.
cli-error-unknown-command = Nieznane polecenie: { $command }
cli-error-unknown-option = Nieznana opcja: { $option }

## Rodzaje interfejsów

cli-kind-ethernet = Ethernet
cli-kind-wifi = Wi-Fi
cli-kind-cellular = komórkowy
cli-kind-tunnel = VPN lub tunel
cli-kind-ppp = PPP
cli-kind-bridge = mostek
cli-kind-loopback = pętla zwrotna
cli-kind-peer-to-peer = Wi-Fi bezpośrednie
cli-kind-other = inny
# Interfejs z rodzajem, np. „en0 (Wi-Fi)”.
cli-interface = { $name } ({ $kind })

## Stany uprawnień

cli-permission-granted = dozwolone
cli-permission-denied = zablokowane
cli-permission-not-determined = jeszcze nie zapytano
cli-permission-restricted = zablokowane przez zasady
cli-permission-service-disabled = usługi lokalizacji są wyłączone
cli-permission-not-required = niepotrzebne w tym systemie
cli-permission-unknown = nie udało się ustalić
cli-permission-not-checked = nie sprawdzono

## „mynetdiag local”

cli-local-title = { -app-name }: połączenie lokalne
cli-local-unsupported = jeszcze niedostępne w tym systemie
cli-local-failed = nie udało się odczytać ({ $error })
cli-local-none = brak
cli-local-default-route = Trasa domyślna: { $interface }, brama { $gateway }
cli-local-default-route-no-gateway = Trasa domyślna: { $interface }, bez bramy
cli-local-no-default-route = Brak trasy domyślnej: komputer nie jest połączony z siecią.
cli-local-other-route = Połączony także: { $interface }, brama { $gateway }
cli-local-interfaces = Interfejsy:
cli-local-interface-connected = { $interface }: połączony
cli-local-interface-no-link = { $interface }: brak łącza
# Szybkość łącza w megabitach na sekundę.
cli-local-link-speed = { $speed } Mb/s
cli-local-duplex-full = pełny dupleks
cli-local-duplex-half = półdupleks
cli-local-dns = DNS:
cli-local-dns-default = wszystkie nazwy: { $servers }
cli-local-dns-domain = nazwy w { $domain }: { $servers }
cli-local-dns-search = domeny wyszukiwania: { $domains }
cli-local-proxy = Proxy:
cli-local-proxy-server = proxy { $protocol }: { $server }
cli-local-proxy-pac = plik automatycznej konfiguracji: { $url }
cli-local-proxy-wpad = automatyczne wykrywanie proxy jest włączone
cli-local-vpn = VPN:
cli-local-vpn-full = { $interface }: { $addresses }, przenosi cały ruch
cli-local-vpn-split = { $interface }: { $addresses }, przenosi tylko część ruchu
cli-local-vpn-service = skonfigurowany VPN „{ $name }”: { $status }
cli-local-routes = Tablica tras: { $count ->
    [one] jedna trasa
    [few] { $count } trasy
   *[many] { $count } tras
} (--json je pokazuje).
cli-local-counters = Liczniki interfejsów:
cli-local-counters-full = { $interface }: pakiety odebrane { $rx_packets } (błędy { $rx_errors }, odrzucone { $rx_drops }), pakiety wysłane { $tx_packets } (błędy { $tx_errors }, odrzucone { $tx_drops }), kolizje { $collisions }
cli-local-counters-bytes = { $interface }: bajty odebrane { $rx_bytes }, bajty wysłane { $tx_bytes }
cli-local-stack = UDP i TCP od uruchomienia systemu:
cli-local-stack-udp = UDP: datagramy na port bez gniazda (często spóźnione odpowiedzi) { $no_socket }, odrzucone z powodu pełnego bufora odbioru { $full }
cli-local-stack-tcp = TCP: segmenty danych wysłane { $sent }, wysłane ponownie { $retransmitted }, przekroczenia czasu retransmisji { $timeouts }
cli-local-stack-tcp-hidden = TCP: macOS pokazuje te liczniki tylko administratorom.
cli-local-permissions = Uprawnienia:
cli-local-permission-location = Lokalizacja (nazwa sieci Wi-Fi): { $state }
cli-local-permission-local-network = Sieć lokalna: { $state }
cli-local-permission-icmp = Ping bez uprawnień administratora: { $state }
cli-local-permission-cli = W macOS narzędzie wiersza poleceń dostaje te uprawnienia od aplikacji, w której działa, np. od terminala, a nie od { -app-name }.

## „mynetdiag local --watch”

cli-watch-started = Obserwuję zmiany sieci ({ $source }). Naciśnij Ctrl+C, aby zakończyć.
cli-watch-source-route-socket = powiadomienia systemu
cli-watch-source-polling = sprawdzanie co 2 sekundy
cli-event-primary-changed = Połączenie przeszło z { $from } na { $to }.
cli-event-primary-gained = Połączono przez { $to }.
cli-event-primary-lost = Rozłączono: brak trasy domyślnej.
cli-event-gateway = Zmieniła się brama.
cli-event-interface-up = { $interface }: połączono.
cli-event-interface-down = { $interface }: rozłączono.
cli-event-addresses = { $interface }: zmieniły się adresy.
cli-event-dns = Zmieniły się serwery DNS.
cli-event-local-network = Uprawnienie „Sieć lokalna”: { $state }
