settings-tab = Ustawienia
settings-description = Cele testów, budżet, przechowywanie danych, język, motyw, uprawnienia, prywatność i aktualizacje.

settings-appearance = Wygląd
settings-theme = Motyw
settings-theme-light = Jasny
settings-theme-dark = Ciemny
settings-theme-system = Systemowy

settings-language = Język
settings-language-help = Zmiana działa od razu. Brakujące teksty są wyświetlane po angielsku.
settings-language-system = Systemowy ({ $language })
settings-language-partial = { $language } (przetłumaczono { $completion })
settings-language-missing =
    { $count ->
        [one] { $count } tekst nie jest jeszcze przetłumaczony i jest wyświetlany po angielsku.
        [few] { $count } teksty nie są jeszcze przetłumaczone i są wyświetlane po angielsku.
       *[many] { $count } tekstów nie jest jeszcze przetłumaczonych i są wyświetlane po angielsku.
    }

settings-translations = Pakiety językowe
settings-translations-help = Folder z plikami .ftl (na przykład de/) umieszczony w tym folderze dodaje język albo nadpisuje teksty istniejącego. Nie trzeba ponownie instalować aplikacji.
settings-translations-folder = Folder
settings-translations-reload = Wczytaj tłumaczenia ponownie
settings-translations-unavailable = Pakiety językowe działają tylko w aplikacji desktopowej.
settings-translations-issues =
    { $count ->
        [one] { $count } problem w pakietach językowych:
        [few] { $count } problemy w pakietach językowych:
       *[many] { $count } problemów w pakietach językowych:
    }
settings-translations-issue-folder-name = Nazwa folderu nie jest kodem języka (przykłady: de, pt-BR); folder jest pomijany.
settings-translations-issue-manifest = Nie da się odczytać pliku language.toml; pakiet działa bez niego.
settings-translations-issue-unreadable = Nie da się odczytać pliku; jest pomijany.
settings-translations-issue-empty = Folder nie zawiera plików .ftl i jest pomijany.
