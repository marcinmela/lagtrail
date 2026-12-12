settings-tab = Settings
settings-description = Test targets, budget, data retention, language, theme, permissions, privacy and updates.

settings-appearance = Appearance
settings-theme = Theme
settings-theme-light = Light
settings-theme-dark = Dark
settings-theme-system = System

settings-language = Language
settings-language-help = Changes apply immediately. Missing texts are shown in English.
# $language – name of the language chosen from the system settings
settings-language-system = System ({ $language })
# $language – the language's own name; $completion – share of translated texts, formatted as a percentage
settings-language-partial = { $language } ({ $completion } translated)
# $count – number of texts missing in the selected language
settings-language-missing =
    { $count ->
        [one] { $count } text is not translated yet and is shown in English.
       *[other] { $count } texts are not translated yet and are shown in English.
    }

settings-translations = Translation packs
settings-translations-help = A folder with .ftl files (for example de/) placed in this folder adds a language or overrides texts of an existing one. No reinstall is needed.
settings-translations-folder = Folder
settings-translations-reload = Reload translations
settings-translations-unavailable = Translation packs are available in the desktop app only.
# $count – number of problems found in translation packs
settings-translations-issues =
    { $count ->
        [one] { $count } problem in translation packs:
       *[other] { $count } problems in translation packs:
    }
settings-translations-issue-folder-name = The folder name is not a language code (examples: de, pt-BR); the folder is skipped.
settings-translations-issue-manifest = language.toml cannot be read; the pack is used without it.
settings-translations-issue-unreadable = The file cannot be read and is skipped.
settings-translations-issue-empty = The folder has no .ftl files and is skipped.
