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

## Permission status (DESIGN §6, ADR 015)

settings-permissions = Permission status
settings-permissions-help = What the operating system lets { -app-name } do. A test stopped by a missing permission is reported as blocked, not as a network fault.
settings-permissions-local-network = Local network access
settings-permissions-location = Location (Wi-Fi network name)
settings-permissions-icmp = Ping without administrator rights
settings-permissions-not-checked = Not checked yet. The check sends a few packets to your local network.
# $time – date and time of the check
settings-permissions-checked = Checked { $time }
# $time – date and time of the scan
settings-permissions-checked-scan = Checked during the scan of { $time }
settings-permissions-check = Check now
settings-permissions-refresh = Refresh

## Speed test (S22, ADR 027)

settings-speed = Speed test
settings-speed-help = Where the speed test sends its data, how much it may use, and the consents you gave. Monitors and manual tests share the daily limit.
settings-speed-server = Server
settings-speed-server-mlab = M-Lab
settings-speed-server-cloudflare = Cloudflare
settings-speed-server-ndt7 = Own ndt7 server
settings-speed-server-http = Own HTTP server
settings-speed-server-mlab-help = The nearest server of Measurement Lab, found automatically. M-Lab publishes every test with your public IP address.
settings-speed-server-cloudflare-help = Cloudflare's public speed test endpoints (speed.cloudflare.com), over HTTPS. Cloudflare sees your IP address like any website; MyNetDiag sends it no results, so nothing is published.
settings-speed-ndt7-url = ndt7 server address
settings-speed-ndt7-url-help = The base address of an ndt-server you run, starting with wss:// or ws://.
settings-speed-download-url = Download URL
settings-speed-download-url-help = A large file or an endpoint that streams data; it is asked again when it ends.
settings-speed-upload-url = Upload URL
settings-speed-upload-url-help = Accepts POST requests with a body and answers once it has read it. Without it, only the download is measured.
settings-speed-streams = Parallel connections
settings-speed-per-test = Data per test
settings-speed-daily = Data per day
settings-speed-latency-target = Latency measured to
# $used – MB used today; $daily – MB a day
settings-speed-used-today = Used today: { $used } of { $daily } MB.
settings-speed-save = Save
settings-speed-saved = Saved.
settings-speed-consents = Consents
settings-speed-consent-mlab = Tests on M-Lab (results published)
settings-speed-consent-cloudflare = Tests on Cloudflare
settings-speed-consent-own = Tests on your own server
# $time – when the consent was given
settings-speed-consent-given = Given { $time }
settings-speed-consent-none = Not given
settings-speed-consent-withdraw = Withdraw
