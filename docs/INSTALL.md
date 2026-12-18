# Installing MyNetDiag

Downloads are on the [releases page](https://github.com/marcinmela/mynetdiag/releases). Each
release has an installer per operating system and a `SHA256SUMS` file.

| System                                 | File                                                       |
| -------------------------------------- | ---------------------------------------------------------- |
| macOS (Apple silicon and Intel)        | `MyNetDiag_<version>_universal.dmg`                        |
| Windows 10 and 11, x64                 | `MyNetDiag_<version>_x64-setup.exe` (or `…_x64_en-US.msi`) |
| Linux x64, any distribution            | `MyNetDiag_<version>_amd64.AppImage`                       |
| Debian, Ubuntu and derivatives         | `MyNetDiag_<version>_amd64.deb`                            |
| Fedora, openSUSE and other RPM systems | `MyNetDiag-<version>-1.x86_64.rpm`                         |

Versions with `-beta` in the name are test versions (see [Updates](#updates)).

> **Builds are not code-signed yet.** The project has no Apple Developer ID or Windows code
> signing certificate so far, so macOS and Windows warn before the first start. The steps below
> get past the warning. Check the download against `SHA256SUMS` first, so you know the file is
> the one the project published. Updates installed from inside the app are verified with the
> project's own update key either way.

## Check the download

Download `SHA256SUMS` into the same folder as the installer, then:

- **macOS:** `shasum -a 256 -c SHA256SUMS --ignore-missing`
- **Linux:** `sha256sum -c SHA256SUMS --ignore-missing`
- **Windows (PowerShell):** `Get-FileHash .\MyNetDiag_<version>_x64-setup.exe -Algorithm SHA256`,
  then compare the hash with the line for that file in `SHA256SUMS`.

The result must say `OK` (or the hashes must be equal). If not, delete the file and download it
again.

## macOS

1. Open the `.dmg` and drag **MyNetDiag** into **Applications**.
2. Open MyNetDiag from Applications. macOS says it cannot verify that the app is free of malware.
   Click **Done** (not "Move to Trash").
3. Open **System Settings → Privacy & Security**, scroll down to **Security**, and click
   **Open Anyway** next to the message about MyNetDiag. The button stays for about an hour after
   step 2.
4. Enter your login password, then click **Open** when macOS asks once more.

macOS remembers the choice; later starts need nothing. Apple's own description of these steps:
[Open a Mac app from an unknown developer](https://support.apple.com/guide/mac-help/mh40616/mac).
On recent macOS versions Control-click → Open no longer skips the warning.

**Permissions.** MyNetDiag asks for **Local Network** access (to test your router) and, for the
Wi-Fi tab, **Location** (macOS shows the Wi-Fi network's name only to apps with location access;
MyNetDiag does not use your location). Until the app is signed with a Developer ID, macOS may ask
for these again after an update.

## Windows

1. Run `MyNetDiag_<version>_x64-setup.exe` (or the `.msi`).
2. **Microsoft Defender SmartScreen** may show "Windows protected your PC". Click **More info**,
   check that the app name is MyNetDiag, then click **Run anyway**.
3. The installer installs for your user only and needs no administrator rights. It downloads the
   Microsoft Edge WebView2 runtime if Windows does not have it yet (Windows 11 has it).

**Smart App Control.** On Windows 11 with Smart App Control turned on, unsigned apps are blocked
and there is no "Run anyway" for a single app
([Microsoft's FAQ](https://support.microsoft.com/windows/smart-app-control-faq-285ea03d-fa88-4d56-882e-6698afdb7003)).
Wait for a signed release, or turn Smart App Control off in **Windows Security → App & browser
control** if you accept that trade-off.

## Linux

### AppImage (any distribution)

```bash
chmod +x MyNetDiag_<version>_amd64.AppImage
./MyNetDiag_<version>_amd64.AppImage
```

AppImages need FUSE 2. On Ubuntu 24.04 and newer install it with `sudo apt install libfuse2t64`,
on Ubuntu 22.04 with `sudo apt install libfuse2`. The AppImage updates itself from inside the app.

### Debian, Ubuntu (`.deb`)

```bash
sudo apt install ./MyNetDiag_<version>_amd64.deb
```

### Fedora, openSUSE (`.rpm`)

```bash
sudo dnf install ./MyNetDiag-<version>-1.x86_64.rpm
```

`.deb` and `.rpm` installs tell you when an update exists, but you install it the same way as the
first time (the app does not run the package manager for you).

**Ping without root.** Linux allows unprivileged ping only for the groups in
`net.ipv4.ping_group_range`. Most desktop distributions allow every user; if ping tests fail with
a permission error, see the Permission status screen in the app.

## Updates

**Settings → Updates** has everything about updates:

- **Check now** asks the update server once. **Check automatically once a day** is off by
  default; when it is on and an update appears, you get a notification. Nothing is installed
  without you.
- **What a check sends:** a request for one small file on GitHub (`github.com`, served from
  GitHub's download servers). GitHub sees your IP address and the app's user agent, as for any
  download. The request carries no identifier, no version number and nothing about your network.
  MyNetDiag has no telemetry.
- **Channels:** **Stable** gets tested versions only. **Beta** gets new versions earlier and may
  have more bugs. After switching from Beta back to Stable you keep the beta version until a newer
  stable version comes out.
- Every update is checked against the project's update signing key before it is installed; a
  download that does not match is refused.
- A copy built from source has no update key: it never checks, and the Updates section says so.

## Uninstalling

- **macOS:** quit MyNetDiag (tray menu → Quit) and move it from Applications to the Trash.
- **Windows:** Settings → Apps → Installed apps → MyNetDiag → Uninstall.
- **Linux:** delete the AppImage, or remove the MyNetDiag package with `apt` or `dnf`.

Your measurements stay in the app's data folder until you delete it: `~/Library/Application
Support/org.mynetdiag.desktop` (macOS), `%APPDATA%\org.mynetdiag.desktop` (Windows),
`~/.local/share/org.mynetdiag.desktop` (Linux).
