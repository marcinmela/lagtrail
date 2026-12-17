wifi-tab = Wi-Fi
wifi-description = Signal over time, nearby networks by channel and roaming.

## The connection (DESIGN §7 B1, B2)

wifi-connection-title = Connection
wifi-demo = Synthetic data
wifi-state-associated = Connected
wifi-state-not-associated = Wi-Fi is on but not connected to a network.
wifi-state-off = Wi-Fi is switched off.
wifi-state-no-wifi = This computer has no Wi-Fi.
wifi-state-read-failed = The Wi-Fi state could not be read.
wifi-state-not-supported = Wi-Fi is not available on this system yet
wifi-not-supported-body = { -app-name } reads Wi-Fi on macOS. Windows and Linux follow in a later version; the other tabs work as usual.
wifi-not-on-route = The internet traffic goes over another connection (a cable, for example), so this Wi-Fi is not what the other tabs measure.
wifi-limited-explained = Signal, noise, channel and speed are still measured below; only the name and the access point are hidden.
wifi-hidden = hidden
wifi-field-network = Network (SSID)
wifi-field-access-point = Access point (BSSID)
wifi-field-signal = Signal (RSSI)
wifi-field-noise = Noise
wifi-field-snr = Signal above the noise (SNR)
wifi-field-rate = Transmit rate
wifi-field-channel = Channel
wifi-field-standard = Standard
wifi-field-security = Security
wifi-field-interface = Interface
wifi-channel-value = { $channel } · { $band } · { $width } MHz
wifi-dbm = { $value } dBm
wifi-db = { $value } dB
wifi-mbps = { $value } Mb/s
wifi-mhz = { $value } MHz
wifi-quality-good = Good signal
wifi-quality-fair = Fair signal
wifi-quality-weak = Weak signal
wifi-standard-legacy = Wi-Fi 802.11a/b/g
wifi-standard-wifi4 = Wi-Fi 4 (802.11n)
wifi-standard-wifi5 = Wi-Fi 5 (802.11ac)
wifi-standard-wifi6 = Wi-Fi 6 (802.11ax)
wifi-standard-wifi7 = Wi-Fi 7 (802.11be)
wifi-security-open = Open, no encryption
wifi-security-owe = Enhanced Open (encrypted, no password)
wifi-security-wep = WEP (not secure)
wifi-security-wpa = WPA (outdated)
wifi-security-wpa-wpa2 = WPA/WPA2 (the outdated WPA still allowed)
wifi-security-wpa2 = WPA2
wifi-security-wpa3 = WPA3
wifi-security-wpa3-transition = WPA3 with WPA2 allowed
wifi-security-enterprise = Enterprise (802.1X)

## Signal over time, roaming (B2, B3)

wifi-signal-title = Signal over time
wifi-range-1h = 1 h
wifi-range-6h = 6 h
wifi-range-24h = 24 h
wifi-range-7d = 7 days
wifi-monitor-none = The history comes from the Wi-Fi monitor, which is not set up yet. It reads the signal every 10 seconds and sends nothing.
wifi-monitor-off = The Wi-Fi monitor is turned off, so no new history is recorded.
wifi-monitor-start = Start the Wi-Fi monitor
wifi-signal-summary = Median { $median }, weakest { $min }; weak (below −75 dBm) { $weak } % of the time.
wifi-signal-empty = No Wi-Fi measurements in this range yet.
wifi-chart-rssi = Signal (RSSI)
wifi-chart-noise = Noise
wifi-chart-fair = fair
wifi-chart-weak = weak
wifi-chart-unit = dBm
wifi-chart-channel = Channel
wifi-events-title = Roaming and disconnects ({ $roams } × roaming, { $drops } × disconnected)
wifi-events-none = No roaming or disconnects in this range.
wifi-event-roamed = Moved to another access point: channel { $from } → { $to }, signal { $before } → { $after } dBm
wifi-event-disconnected = Disconnected; connected again after { $duration }
wifi-event-disconnected-open = Disconnected (not connected again in this range)
wifi-event-channel = The channel changed: { $from } → { $to }
wifi-seconds = { $n } s
wifi-minutes = { $n } min

## Radio environment (B4)

wifi-environment-title = Nearby networks
wifi-scan = Scan
wifi-scan-again = Scan again
wifi-scan-hint = A scan listens on every channel for a few seconds, so the Wi-Fi pauses briefly. It runs only when you click; nothing is saved.
wifi-scan-unavailable = Scanning needs Wi-Fi switched on.
wifi-scan-time = { $count } networks, scanned { $time }
wifi-suggestion-title = A less busy channel
wifi-suggestion = Channel { $current } is shared with { $currentNetworks } networks, together as busy as { $currentLoad } strong neighbours. Channel { $channel } has { $networks }, as busy as { $load }. The channel is set on the router.
wifi-suggestion-none = Channel { $current } is shared with { $currentNetworks } networks, together as busy as { $currentLoad } strong neighbours; no channel of this band is clearly less busy.
wifi-hidden-network = (hidden network)
wifi-current = connected
wifi-networks-table = Nearby networks
wifi-column-network = Network
wifi-column-channel = Channel
wifi-column-width = Width
wifi-column-signal = Signal
wifi-column-access-point = Access point
