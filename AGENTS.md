# X8 Monitor release instructions

The owner authorizes automatic publication of future **approved** X8 Monitor builds to the private repository `talha252/luxsin-x8` on `main`. This applies to the Android app only. It does not authorize publishing X8 firmware, private signing material, credentials, device records or unapproved builds.

- When the owner approves a particular signed APK for release, publish that exact build as part of the same task. No additional publication confirmation is needed. If approval names a version, use the digest from the corresponding reviewed build report. Never substitute a rebuild with a different digest.
- Verify the destination is still private. Compare the current remote feed and immutable APK names. Check the app signature, package, assets and version with `android/prepare_update.py`, passing `--approved-sha256` with the approved digest and `--notes` with a short release summary.
- Commit the reviewed source, the versioned APK in `distribution/android` and `android/approved.json` to the private main branch. The approved-build workflow handles feed promotion. Check the run and verify the remote result. If the workflow cannot run, execute `android/publish_approved.py` locally against the current feed and publish the validated feed and APK through the private GitHub connector. Never override a failed validation. Never force-push or remove previous release files.
- Retrieve the remote `stable.json` and its versioned APK from main and verify the downloaded bytes with the Android feed reader and signing checks described in [the update guide](android/docs/updates.md). Report any failure and distinguish repository verification from phone installation.

## GitHub-only delivery

- Deliver approved Android updates through this private GitHub feed. Do not attach APKs in chat, upload a separate copy or direct the owner to sideload them. Link to the repository and verification run and give the in-app update step.
- Distinguish built, published and installed. A local build or a GitHub source commit alone never establishes publication. After verification, record the release and evidence in [CHANGELOG.md](CHANGELOG.md) and refresh the [roadmap](ROADMAP.md). Report installation only with device evidence.
