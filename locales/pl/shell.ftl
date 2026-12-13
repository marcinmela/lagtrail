# Powłoka aplikacji: panel boczny, wspólne teksty.

-app-name = MyNetDiag

shell-app-name = { -app-name }
shell-navigation = Nawigacja główna
shell-empty-tab = Ta zakładka jest na razie pusta. Jej zawartość pojawi się w kolejnej wersji.

## Ikona w zasobniku systemowym (ADR 015)

shell-tray-open = Otwórz { -app-name }
shell-tray-scan = Uruchom szybki skan
shell-tray-quit = Zakończ { -app-name }
shell-tray-tooltip = { -app-name }
shell-tray-tooltip-scanning = { -app-name }: trwa skan

## Postęp skanu, widoczny w panelu bocznym i w zakładce Diagnostyka

shell-scan-running = Trwa skan
shell-scan-phase-starting = Uruchamianie…
shell-scan-phase-fingerprint = Odczyt odcisku sieci
# $stage – numer trwającego etapu, od 1; $stages – liczba etapów
shell-scan-phase-stage = Etap { $stage } z { $stages }
shell-scan-phase-final-check = Sprawdzanie, czy sieć się nie zmieniła

## Problemy z zapisem (komunikat nad każdą zakładką)

shell-storage-newer-schema = Wyniki nie są zapisywane
    .body = Bazę danych utworzyła nowsza wersja aplikacji { -app-name }. Zaktualizuj aplikację. Do tego czasu wyniki są przechowywane tylko do zamknięcia aplikacji { -app-name }.
shell-storage-open-failed = Wyniki nie są zapisywane
    .body = Nie udało się otworzyć bazy danych. Wyniki są przechowywane tylko do zamknięcia aplikacji { -app-name }.

## Błędy poleceń

shell-error-scan-already-running = Skan już trwa.
shell-error-storage-failed = Nie udało się odczytać ani zapisać bazy danych.
shell-error-engine-stopped = Silnik pomiarów się zatrzymał. Uruchom ponownie { -app-name }.
shell-error-not-supported = Ta funkcja nie jest dostępna w tym systemie.
shell-error-open-failed = Nie udało się otworzyć ustawień systemowych.
shell-error-check-failed = Nie udało się przeprowadzić sprawdzenia.
shell-error-monitor-invalid = Ustawienia monitora są nieprawidłowe.
shell-error-monitor-over-budget = Monitory wysyłałyby więcej niż 20 pakietów na sekundę. Wydłuż odstęp albo wyłącz któryś monitor.
shell-error-monitor-not-found = Ten monitor już nie istnieje.
shell-error-unknown = Coś poszło nie tak.
