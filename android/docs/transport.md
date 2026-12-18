# X8 Monitor · Android transport

## First connection

Use a trusted home network shared by the phone and X8. The address field starts empty on a fresh install and remembers the last address entered on the phone. If DHCP changes it, use the IP shown on the X8. Connect manually. A plain number from `/msgCount` establishes that the counter answers, but the app waits for a valid model and numeric firmware version before showing live status.

The stock [Luxsin API](https://am.luxsinaudio.com/ota/202607/x8/4d2ab/README.md) uses unauthenticated HTTP. Another client on the LAN could still change settings. Keep this address private and off the public internet. Never use the monitor as evidence of electrical mute, a calibrated volume limit or successful recovery.

## Transport and UI boundary

The dashboard and simulator load separate packaged assets. Both WebViews disable network loads, access to general local files, content providers, secondary windows and external navigation. The dashboard has a native bridge and no DOM storage. The non-exported simulator has DOM storage for its local lab state and no native bridge. Opening the simulator cancels an active dashboard read. Android 30 and newer apply system-bar, keyboard and cutout insets to the content area. The manifest targets API 35. The X8 client uses INTERNET. The separate [Android app updater](updates.md) uses a fixed GitHub endpoint, Android scheduling and system installation approval. Its native bridge accepts only named actions and returns a status snapshot. The simulator has no access to this bridge.

The dashboard passes a kind and the selected private IPv4 address. The native client builds one of three fixed URLs using port 80. Hostnames, schemes, ports, paths, suffixes, leading zeros and final octets 0 or 255 are rejected. Only literal addresses in 10/8, 172.16/12 or 192.168/16 are accepted. Delivery still depends on the active Android network route. A VPN or client isolation may prevent local connectivity.

| Bridge kind | Only allowed GET | Result | Maximum body size |
| --- | --- | --- | --- |
| counter | `/msgCount` | Integer | 256 bytes |
| state | `/dev/info.cgi?action=syncData` | Allowlisted status fields | 256 KiB |
| peq | `/dev/info.cgi?action=syncPeq` | Normalized preset list and selected index | 2 MiB |

The client bypasses proxies, disables redirects and caching, requires HTTP 200 and accepts a single in-flight read. Connect and socket read timeouts are 2.0 and 3.2 seconds. A separate 8-second foreground deadline invalidates the pending callback and schedules disconnection. Each activity pause invalidates outstanding work. Delayed completions cannot revalidate a later session. Opening another address cancels the previous request. Preferences store the selected IP. Named EQ versions, notes, listening history and room traces use a separate [app-private library](library.md). Raw AI requests are never stored as preferences. No raw responses, MAC, Bluetooth name, track or artist are passed to JavaScript or logged by the transport.

Both transmitted and decompressed data are bounded. Gzip is recognized from the body signature. Sync replies can be already-decoded UTF-8 JSON or Luxsin’s custom Base64 with optional padding. Invalid JSON, duplicate keys, nonfinite values, malformed UTF-8 and noncanonical encoding are rejected. A state reply must contain exactly the model string `Luxsin-X8` and an integer version from 0 through 4294967295. The number remains opaque. Optional out-of-range enum values are omitted. Unknown names in a valid preset filter remain visible to the graph validator. If one preset is malformed, its slot stays in place with an unreadable marker. If the entire bank is malformed, the app rejects it. The bridge exposes no setting operations.

## Overview in 0.9.0

Connecting starts with status. The new dashboard does not request the preset bank at startup. **Load curve** enables preset reads through the same serialized queue as the EQ screen. It requests a new bank immediately or after the pending read. While this mode is active, the foreground scheduler refreshes the bank after invalidation or 30 seconds. Moving to another tab ends this dashboard request. The EQ tab has its own activation. Returning to Overview can reuse a recent valid bank.

The miniature plot excludes preamp and uses the reported PCM rate where supported. For unknown rates, DSD and rates above 192 kHz, 48 kHz is labeled as a reference. A changed selection or counter, a failed read or a pause invalidates the bank. The dashboard hides the preview for stale, expired or unreadable data. The read-only connection check can also supply a fresh bank.

## Connection check in 0.7.0

**Activity → Run check** takes over the existing single-request queue. The app cancels an outstanding poll, starts a fresh syncData read, checks msgCount and requests syncPeq only after the previous steps pass. A changed counter stops that check and triggers a status refresh. If a common counter is absent, only available selectors and ranges can be compared. Even a pass cannot establish an atomic snapshot. Each duration covers dispatch through the JavaScript callback.

The report lists outcomes and elapsed milliseconds for each attempted read, the raw firmware ID if available, preset totals, unreadable slots and the number of successful reconnections after failures in this session. A partial bank can pass transport validation and still show **Review**. **Last check** is a snapshot. The header shows current reachability. A failure on the first read leaves a diagnostic on the connection screen. An interrupted test is marked paused. A new check replaces the result. The demo never generates a live report.

The report generator uses fixed status codes and numbers. A separate native validator limits clipboard text to that format. **Copy report** copies the diagnostic. AI EQ has separate copy operations for a user-reviewed request and a generated Batch Edit block. The app never reads the clipboard programmatically. If the clipboard is unavailable, the user can select the text manually. Reports are never written to preferences. Other applications with access to the system clipboard may see copied text.

When a preset read fails due to timeout or loss of connectivity, the app clears the comparison, marks the dashboard stale and rechecks status with backoff. After successful revalidation, it retries the preset read once if the EQ screen is still visible or Overview is still requesting the curve. A second failure requires an explicit preset refresh or reopening the view. Malformed data and unsupported endpoints stay on manual retry.

## Bridge contract

| Dashboard call | Behavior |
| --- | --- |
| `X8.getAddress()` | Returns a prefilled private address. |
| `X8.saveAddress(host)` | Validates and stores the local address, cancels a prior read and returns a boolean. |
| `X8.read(host, kind, id)` | Sends only an approved read for the saved host. The callback is `window.x8Reply(id, ok, data)`. A failure contains only a fixed error code. |
| `X8.copyReport(text)` | Copies a strictly formatted report in the foreground, returning false if validation or clipboard access fails. |
| `X8.copyDesign(text)` | Copies a bounded EQ request or a ten-band Batch Edit block in the foreground. |
| `X8.getRecipe(device)` | Reads a legacy private preference only for the initial 0.11 migration. |
| `X8Files.load()`, `X8Files.save(text)` | Read or replace the private library snapshot. No caller-provided paths. |
| `X8Files.pick(kind)`, `X8Files.exportBackup(json)` | Opens Android’s local picker for a backup or left or right measurement. File transfers run off the UI thread. |
| `X8.stop()` | Invalidates pending work. The UI clears its outstanding request on disconnect. |
| `X8.openSimulator()` | Opens the offline activity. Use Android Back to return. |

When defined, `window.x8Lifecycle(false)` and `window.x8Lifecycle(true)` inform the dashboard of foreground changes. The native client also independently refuses reads while the dashboard is paused. The simulator exposes none of these methods.

## Tests

The host suite uses an in-memory fake HTTP connection whose `connect()` fails if called. For a repeat run, start in the source bundle root with a JDK and an empty output directory. Compile the three platform-independent classes and the test using `javac -encoding UTF-8 -d build/test-transport android/src/com/lab/x8/Json.java android/src/com/lab/x8/X8Client.java android/src/com/lab/x8/X8Protocol.java android/tests/com/lab/x8/TransportTest.java`. Then invoke `java -cp build/test-transport com.lab.x8.TransportTest` to run the fixtures without a device.

The suite passed 313 assertions, including synthetic counters, response parsing, filtering, redirect rejection, malformed data, timeouts, cancellation private address validation and clipboard filtering. The Android classes compiled against API 35. Installation, physical-device lifecycle, actual response schemas and LAN reachability from Android still require a device test.
