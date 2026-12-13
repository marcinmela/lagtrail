connection-tab = Połączenie
connection-description = Wszystko o lokalnym podłączeniu: interfejsy, adresy, DNS, trasy, VPN i proxy, router, publiczne IP i uprawnienia.

## Strona (S12)

# $time – data i godzina odczytu
connection-read-at = Odczytano { $time }. Odczyt niczego nie wysyła przez sieć.
connection-refresh = Odczytaj ponownie
connection-value-none = brak
connection-value-unknown = nieznane
connection-offline = brak połączenia
connection-section-unsupported = Jeszcze niedostępne w tym systemie.
connection-section-failed = Nie udało się odczytać.

## Rodzaje interfejsów i łącze

connection-kind-ethernet = Kabel
connection-kind-wifi = Wi-Fi
connection-kind-cellular = Sieć komórkowa
connection-kind-tunnel = VPN lub tunel
connection-kind-ppp = PPP
connection-kind-bridge = Mostek
connection-kind-loopback = Pętla zwrotna
connection-kind-peer-to-peer = Wi-Fi bezpośrednie
connection-kind-other = Inny
connection-duplex-full = pełny dupleks
connection-duplex-half = półdupleks
# $value – prędkość łącza w gigabitach na sekundę
connection-speed-gbps = { NUMBER($value, maximumFractionDigits: 1) } Gb/s
# $value – prędkość łącza w megabitach na sekundę
connection-speed-mbps = { NUMBER($value, maximumFractionDigits: 0) } Mb/s

## Ta sieć: nazwa i odcisk (DESIGN §9.1)

connection-network-title = Ta sieć
# $name – nazwa nadana sieci przez użytkownika
connection-network-title-named = Ta sieć: „{ $name }”
connection-name-label = Nazwa
connection-name-help = Nadaj sieci nazwę, np. Dom albo Biuro. { -app-name } rozpozna ją następnym razem, także po przejściu między kablem a Wi-Fi.
connection-name-placeholder = Dom
connection-name-save = Zapisz
connection-name-unavailable = Ta sieć nie ma bramy, więc nie można jej rozpoznać ani nazwać.
connection-fingerprint-title = Odcisk sieci
connection-fp-interface = Interfejs
connection-fp-gateway = Brama
connection-fp-gateway-mac = MAC bramy
connection-fp-gateway-mac-hidden = niewidoczny (macOS często go ukrywa)
connection-fp-dhcp = Serwer DHCP
connection-dhcp-no-lease = brak dzierżawy DHCP
connection-fp-dns = Serwery DNS
connection-fp-vpn = VPN
connection-vpn-off = wyłączony
connection-vpn-full = włączony, przenosi cały ruch
connection-vpn-split = włączony, przenosi część ruchu
connection-fp-proxy = Proxy
connection-proxy-on = skonfigurowane
connection-proxy-off = brak
connection-fp-local-network = Uprawnienie „Sieć lokalna”
connection-fp-public-address = Adres publiczny
connection-fp-origin = Dostawca (AS)
# $asn – numer AS (same cyfry)
connection-as = AS{ $asn }
connection-fp-first-hop = Pierwszy publiczny węzeł
connection-lookup-not-found = nie znaleziono
connection-lookup-failed = zapytanie nie dostało odpowiedzi
connection-lookup-skipped = nie sprawdzano
connection-lookup-disabled = sprawdzanie wyłączone
# $time – data i godzina skanu
connection-public-source = Adres publiczny, dostawca i pierwszy węzeł ze skanu z { $time }.
connection-public-none = Nie ma jeszcze skanu tej sieci. Szybki skan (Diagnostyka) sprawdzi adres publiczny i dostawcę oraz znajdzie pierwszy publiczny węzeł.

## Uprawnienia

connection-permissions-title = Uprawnienia
connection-permission-local-network = Sieć lokalna
connection-permission-location = Lokalizacja (nazwa sieci Wi-Fi)
connection-permission-icmp = Ping bez uprawnień administratora
# $state – stan uprawnienia; $time – kiedy je sprawdzono
connection-permission-checked = { $state } (sprawdzono { $time })
connection-permission-not-checked = jeszcze niesprawdzone w tej sesji
connection-permission-granted = dozwolone
connection-permission-denied = zablokowane
connection-permission-not-determined = jeszcze bez decyzji
connection-permission-restricted = ograniczone
connection-permission-service-disabled = wyłączone w systemie
connection-permission-not-required = niepotrzebne w tym systemie
connection-permission-unknown = nieznane
connection-permissions-settings = Stan uprawnień w Ustawieniach →

## Znane sieci

connection-networks-title = Nazwane sieci
connection-networks-empty = Żadna sieć nie ma jeszcze nazwy.
connection-networks-name = Nazwa
connection-networks-unnamed = bez nazwy
connection-networks-first-seen = Pierwszy raz nazwana
connection-networks-current = bieżąca
connection-networks-rename = Zmień nazwę
connection-networks-cancel = Anuluj

## Interfejsy

connection-interfaces-title = Interfejsy
# $count – wszystkie interfejsy systemu
connection-interfaces-all = { $count ->
    [one] Pokaż { $count } interfejs
    [few] Pokaż wszystkie { $count } interfejsy
   *[other] Pokaż wszystkie { $count } interfejsów
}
connection-interface-name = Interfejs
connection-interface-kind = Rodzaj
connection-interface-state = Stan
connection-interface-addresses = Adresy
connection-interface-mac = MAC
connection-interface-link = Łącze
connection-interface-mtu = MTU
connection-interface-primary = główny
connection-interface-connected = połączony
connection-interface-no-link = brak łącza

## Trasa domyślna

connection-route-title = Trasa domyślna
connection-route-none = Brak trasy domyślnej: komputer nie jest podłączony do sieci.
connection-route-interface = Interfejs
connection-route-gateway = Brama
connection-route-no-gateway = brak (trasa nie ma następnego skoku)
connection-route-others = Podłączone także
# $interface – nazwa interfejsu; $gateway – jego brama
connection-route-other = { $interface }, brama { $gateway }
connection-route-on-link = w łączu

## DNS

connection-dns-title = DNS
connection-dns-scope = Resolwer
connection-dns-scope-default = domyślny
connection-dns-scope-supplemental = dla części nazw
connection-dns-scope-scoped = dla jednego interfejsu
connection-dns-names = Nazwy
connection-dns-all-names = wszystkie nazwy
connection-dns-servers = Serwery
connection-dns-search = Domeny wyszukiwania
connection-dns-interface = Interfejs

## VPN i proxy

connection-vpn-proxy-title = VPN i proxy
connection-vpn-title = VPN
connection-vpn-none = Żaden tunel VPN nie działa.
# $interface – interfejs tunelu; $addresses – jego adresy
connection-vpn-tunnel-full = { $interface }: { $addresses }, przenosi cały ruch
connection-vpn-tunnel-split = { $interface }: { $addresses }, przenosi tylko część ruchu
# $name – nazwa konfiguracji VPN; $status – jej stan według systemu
connection-vpn-service = Skonfigurowany VPN „{ $name }”: { $status }
connection-proxy-title = Proxy
connection-proxy-none = Nie skonfigurowano żadnego proxy.
# $protocol – HTTP, HTTPS lub SOCKS; $server – host i port
connection-proxy-server = Proxy { $protocol }: { $server }
# $url – adres pliku konfiguracji
connection-proxy-pac = Plik automatycznej konfiguracji: { $url }
connection-proxy-wpad = Automatyczne wykrywanie proxy jest włączone.

## Tablica tras

connection-routes-title = Tablica tras
# $count – liczba tras
connection-routes-title-count = { $count ->
    [one] Tablica tras: { $count } trasa
    [few] Tablica tras: { $count } trasy
   *[other] Tablica tras: { $count } tras
}
connection-routes-destination = Cel
connection-routes-next-hop = Następny skok
connection-routes-interface = Interfejs
connection-routes-flags = Flagi
connection-routes-default = domyślna
connection-routes-scoped = z zakresem
connection-routes-static = statyczna
connection-routes-dynamic = dynamiczna
connection-routes-reject = odrzucająca

## Liczniki

connection-counters-title = Liczniki interfejsów i statystyki UDP/TCP
connection-counters-received = Odebrane
connection-counters-sent = Wysłane
connection-counters-errors = Błędy (we / wy)
connection-counters-drops = Odrzucone (we / wy)
connection-counters-collisions = Kolizje
# $bytes – liczba bajtów, już sformatowana
connection-counters-bytes = { $bytes } B
connection-counters-note = Pakiety od uruchomienia systemu.
connection-stack-title = UDP i TCP od uruchomienia systemu
# $noSocket – datagramy do portu bez gniazda; $full – odrzucone, bo bufor był pełny
connection-stack-udp = UDP: datagramy do portu bez gniazda (często spóźnione odpowiedzi) { $noSocket }, odrzucone z powodu pełnego bufora odbioru { $full }
# $sent, $retransmitted, $timeouts – liczniki TCP
connection-stack-tcp = TCP: wysłane segmenty danych { $sent }, retransmitowane { $retransmitted }, przekroczenia czasu retransmisji { $timeouts }
connection-stack-tcp-hidden = TCP: macOS pokazuje te liczniki tylko administratorom.
