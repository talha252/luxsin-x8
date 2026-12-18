# X8 Monitor release history

[Project home](README.md) · [Live feed](distribution/android/stable.json) · [Update help](android/docs/updates.md) · [Roadmap](ROADMAP.md)

The phone reads the stable feed on the private main branch. A build appears here as published only after promotion and a successful delivery check.

## v0.16.0 · 18 December 2026

**Published** · version code 1600 · [Feed promotion](https://github.com/talha252/luxsin-x8/commit/a38fab14bb8a86bd58402b835bb312a3d82a28a7) · [Delivery check](https://github.com/talha252/luxsin-x8/actions/runs/50231502481)

- Turn the volume ring or drag its center. The mint arc follows your finger. The gold marker and number show the last confirmed X8 reading. Each completed gesture requests at most one step.
- Tap the gold waves to rotate the 3D spectrum, compare EQ models or view stereo VU meters. Demo works offline. Phone playback requires permission and a player that allows capture.
- Startup checks and automatic installation requests are included. Android may require a tap to finish.

**Upgrading from v0.14.0** · Use **App updates → Check now → Install update** once. The startup updater was developed in v0.15.0 and first reached this feed in v0.16.0. There is no intermediate installation.

The previous readers recognized the published upgrade in replay tests. Installation, saved settings and capture permission on the Honor still need device verification.

## v0.14.0 · Previous stable

[Delivery check](https://github.com/talha252/luxsin-x8/actions/runs/50227266025) · version code 1400

Added the dashboard volume control with explicit unlocking, one-step changes, readback and automatic relocking. This was the version offered by **Check now** until the v0.16.0 promotion.

For earlier builds, see the [feed history](https://github.com/talha252/luxsin-x8/commits/main/distribution/android/stable.json).
