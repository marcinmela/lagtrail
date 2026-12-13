comparisons-tab = Porównania
comparisons-description = Macierz eksperymentów i porównanie dwóch okresów.

## Nagłówek i eksperymenty

# $name – nazwa eksperymentu; $runs – liczba pomiarów
comparisons-chip = Eksperyment: „{ $name }” · { $runs ->
    [one] { $runs } pomiar
    [few] { $runs } pomiary
   *[other] { $runs } pomiarów
}
comparisons-pick = Eksperyment
comparisons-new = Nowy eksperyment
# $date – bieżąca data i godzina
comparisons-new-default = Eksperyment z { $date }
comparisons-name-label = Nazwa
comparisons-save = Zapisz
comparisons-cancel = Anuluj
comparisons-menu = Działania eksperymentu
comparisons-rename = Zmień nazwę
comparisons-delete = Usuń eksperyment
# $name – nazwa eksperymentu
comparisons-delete-body = Usunąć „{ $name }”? Jego pomiary zostaną na liście skanów.
comparisons-empty = Eksperyment powtarza te same testy po każdej zmianie, którą wprowadzisz: kabel zamiast Wi-Fi, inna sieć, restart routera. Porównanie pokazuje, gdzie leży problem. Pierwszy pomiar mierzy stan obecny.
comparisons-demo-show = Pokaż demo
comparisons-demo-close = Zamknij demo
comparisons-demo-title = Demo: przykładowe dane
comparisons-demo-body = Pięć pomiarów z sesji, od której zaczął się { -app-name }, ze zmyślonymi adresami: kabel, Wi-Fi, przypadkiem inna sieć, restart routera i znowu kabel. Nic nie jest zapisywane.

## Błędy tej karty

comparisons-error-not-found = Ten eksperyment już nie istnieje.
comparisons-error-no-step = Żaden krok eksperymentu nie jest w toku.
comparisons-error-invalid-name = Wpisz nazwę.
comparisons-error-run-not-found = Ten skan już nie istnieje.

## Macierz (makieta 04)

comparisons-matrix-title = Macierz porównań
comparisons-matrix-subtitle = ten sam zestaw testów w każdym pomiarze
comparisons-row-test = Test
comparisons-row-gateway = Brama · interfejs
comparisons-row-first-hop = Pierwszy węzeł operatora
comparisons-row-provider = Operator (AS)
comparisons-row-dns-flows = UDP/53 (DNS): dobre przepływy
comparisons-row-tcp-flows = TCP 443: dobre przepływy
comparisons-row-icmp-flows = Ping: dobre przepływy
comparisons-row-ping-targets = Ping: odpowiadające adresy
comparisons-row-system-dns = Systemowy DNS: zapytania z odpowiedzią
comparisons-row-dead-flows = Martwe przepływy
comparisons-row-verdict = Werdykt
# $dead – martwe przepływy; $whole – przepływy z werdyktem
comparisons-dead-flows-yes = tak ({ $dead } z { $whole })
comparisons-dead-flows-no = nie
comparisons-not-measured = Nie zmierzono
comparisons-verdict-fault = Usterka
comparisons-verdict-ok = OK
comparisons-verdict-not-usable = Bezużyteczny
comparisons-link-cable = Kabel
comparisons-link-wifi = Wi-Fi
comparisons-link-cellular = Sieć komórkowa
comparisons-link-other = Inne połączenie
comparisons-column-other-network = Inna sieć
comparisons-column-different = inna sieć
comparisons-column-unknown = sieć nieznana
comparisons-column-before-restart = przed restartem
comparisons-column-after-restart = po restarcie

## Automatyczne wnioski. $runs i $others to litery pomiarów („A, B”); $change to nazwa zmiany.

comparisons-conclusions-title = Automatyczne wnioski
comparisons-conclusions-none = Na razie brak wniosków.
comparisons-conclusion-link-ruled-out = Kabel, port, stacja dokująca i karta sieciowa wykluczone: ta sama usterka przez kabel i przez Wi-Fi ({ $runs }).
comparisons-conclusion-only-wifi = Usterka występuje tylko przez Wi-Fi ({ $runs }), a przez kabel nie ({ $others }): podejrzane jest łącze Wi-Fi.
comparisons-conclusion-only-cable = Usterka występuje tylko przez kabel ({ $runs }), a przez Wi-Fi nie ({ $others }): podejrzany jest kabel, port, stacja dokująca albo karta sieciowa.
comparisons-conclusion-computer-ruled-out = Ten komputer działa w innej sieci ({ $runs }), a w Twojej występuje usterka ({ $others }): komputer jest w porządku.
comparisons-conclusion-fault-follows-computer = Usterka występuje także w innej sieci ({ $runs }): podejrzany jest ten komputer albo jego oprogramowanie.
comparisons-conclusion-other-network = { $runs } ma inny odcisk sieci: nic nie mówi o Twoim routerze.
comparisons-conclusion-cleared-by-change = Usterka zniknęła po zmianie „{ $change }” ({ $runs }, w porównaniu z { $others }).
comparisons-conclusion-intermittent = Wynik zmienił się bez żadnej zmiany ({ $runs }): usterka pojawia się i znika, więc porównuj więcej niż jeden pomiar w każdym układzie.
comparisons-conclusion-cleared-by-restart = Po restarcie routera usterka zniknęła ({ $runs }).
comparisons-conclusion-restart-did-not-help = Restart routera nie pomógł: usterka pozostała ({ $runs }).
comparisons-conclusion-router-is-cause = Bez Twojego routera usterki nie ma ({ $runs }): przyczyną jest router.
comparisons-conclusion-beyond-router = Bez Twojego routera usterka pozostaje ({ $runs }): przyczyna leży za routerem, u operatora.
comparisons-conclusion-router-or-isp-session = Przyczyna: router (NAT) albo sesja u operatora. Nie da się ich rozróżnić, bo restart zmienił jedno i drugie naraz.
comparisons-conclusion-if-it-returns = Jeśli wróci: najpierw zapisz dowody, potem połącz się z pominięciem routera.
comparisons-conclusion-not-usable = { $runs } nie nadaje się do porównania (sieć zmieniła się w trakcie pomiaru albo nic nie zmierzono).
comparisons-conclusion-need-more-runs = Wykonaj co najmniej jeden eksperyment, żeby mieć z czym porównać.
comparisons-conclusion-no-fault = Żaden pomiar nie pokazuje usterki: nie ma czego porównywać.

## Zmiany (DESIGN §9.2): tytuł, .how (instrukcja) i .tests (co wyklucza)

comparisons-change-baseline = Stan obecny
    .how = Niczego nie zmieniaj: { -app-name } zmierzy połączenie takie, jakie jest teraz.
    .tests = Punkt odniesienia dla wszystkich kolejnych pomiarów.
comparisons-change-repeat = Jeszcze raz, bez zmian
    .how = Niczego nie zmieniaj: { -app-name } powtórzy te same testy.
    .tests = Pokazuje, czy usterka jest stała, czy pojawia się i znika.
comparisons-change-to-cable = Kabel zamiast Wi-Fi
    .how = Podłącz komputer kablem do tego samego routera, potem wyłącz Wi-Fi. { -app-name } zauważy zmianę.
    .tests = Wyklucza albo potwierdza łącze Wi-Fi.
comparisons-change-to-wifi = Wi-Fi zamiast kabla
    .how = Odłącz kabel i połącz się z tym samym routerem przez Wi-Fi. { -app-name } zauważy zmianę.
    .tests = Wyklucza albo potwierdza kabel, port, stację dokującą i kartę sieciową.
comparisons-change-wifi-band = Inny kanał lub pasmo Wi-Fi
    .how = W ustawieniach routera przenieś Wi-Fi na inny kanał albo pasmo (2,4 / 5 GHz), potem połącz się ponownie.
    .tests = Wyklucza albo potwierdza zakłócenia radiowe.
comparisons-change-software-off = Bez VPN, antywirusa i filtra
    .how = Wyłącz na chwilę VPN, antywirusa, zaporę albo filtr treści na tym komputerze, potem kliknij „Gotowe”.
    .tests = Wyklucza albo potwierdza oprogramowanie na tym komputerze.
comparisons-change-other-dns = Inny serwer DNS
    .how = Ustaw na tym komputerze inny serwer DNS (na przykład publiczny), potem kliknij „Gotowe”.
    .tests = Odróżnia serwer DNS od samego połączenia.
comparisons-change-router-restart = Restart routera
    .how = Uruchom router ponownie (wyłącz, odczekaj 30 sekund, włącz) i poczekaj, aż wróci. Zostań w tej samej sieci.
    .tests = Czyści stan routera i sesję u operatora naraz, więc nie odróżni jednego od drugiego.
comparisons-change-bypass-router = Bez routera
    .how = Podłącz komputer kablem bezpośrednio do modemu albo ONT. { -app-name } spodziewa się tu innej sieci.
    .tests = Odróżnia router od operatora. Niemożliwe, gdy router jest wbudowany w modem.
comparisons-change-other-router = Inny router
    .how = Podłącz inny router w miejsce Twojego i połącz się z nim. { -app-name } spodziewa się tu innej sieci.
    .tests = Odróżnia router od operatora.
comparisons-change-other-network = Inna sieć
    .how = Połącz się z inną siecią, na przykład z hotspotem w telefonie. { -app-name } spodziewa się tu innej sieci.
    .tests = Odróżnia ten komputer od Twojego domowego łącza.

## Zapisz dowody przed restartem

comparisons-evidence-title = Najpierw zapisz dowody
comparisons-evidence-body = Restart kasuje stan, w którym widać usterkę. Zachowaj pomiar wykonany tuż przed nim: zostanie zapisany jako dowód dla operatora.
# $run – litera pomiaru
comparisons-evidence-saved = Pomiar { $run } pokazuje usterkę i jest świeży: to jest dowód.
comparisons-evidence-stale = Pomiar { $run } pokazuje usterkę, ale ma ponad 30 minut. Przed restartem wykonaj testy jeszcze raz.
comparisons-evidence-none = Najnowszy pomiar w Twojej sieci nie pokazuje usterki: nie ma czego zapisywać.
comparisons-evidence-run-now = Wykonaj testy teraz

## Krok w toku

comparisons-step-title = Krok eksperymentu
comparisons-step-cancel = Przerwij krok
comparisons-step-waiting = Czekam na zmianę sieci…
comparisons-step-waiting-manual = Kliknij „Gotowe”, gdy zmiana będzie wprowadzona.
comparisons-step-no-network = Brak sieci. Czekam na połączenie…
comparisons-step-done = Gotowe
comparisons-step-settling = Sieć się zmieniła. Czekam, aż się ustabilizuje…
comparisons-step-starting = Uruchamiam testy…
comparisons-step-run = Uruchom testy
comparisons-step-running = Testy trwają.
comparisons-step-elsewhere = Trwa krok innego eksperymentu.
comparisons-step-open = Otwórz go
# $run – litera pierwszego pomiaru w Twojej sieci
comparisons-check-same = Ta sama sieć co w pomiarze { $run }.
# $gateway – adres bramy
comparisons-check-different = Inna sieć (brama { $gateway }).
comparisons-check-unknown = Sieci nie da się jeszcze rozpoznać.
# $link – rodzaj połączenia; $name – interfejs
comparisons-check-interface = Połączenie: { $link } ({ $name }).
comparisons-check-mismatch-title = Nie tego oczekuje ten krok
comparisons-check-no-network = Brak połączenia z siecią.
comparisons-check-expected-same = Oczekiwano tej samej sieci, a jesteś w innej. Pomiar tutaj zostanie oznaczony i oddzielony od Twojej sieci.
comparisons-check-expected-different = Oczekiwano innej sieci, a nadal jesteś w swojej.
comparisons-check-expected-interface = Oczekiwano połączenia: { $link }.
comparisons-check-run-anyway = Uruchom mimo to
comparisons-check-again = Sprawdź ponownie

## Kolejne eksperymenty

comparisons-next-title = Kolejny eksperyment
comparisons-next-order = najpierw najwięcej informacji najmniejszym kosztem
comparisons-next-baseline = Najpierw zmierz stan obecny: to punkt odniesienia dla każdego porównania.
comparisons-next-baseline-start = Zmierz teraz
comparisons-next-suggested = sugerowany
comparisons-next-other-network = inna sieć
comparisons-next-start = Start
