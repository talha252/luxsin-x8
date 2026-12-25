# X8 Monitor release instructions

The owner has given standing authorization to publish X8 Monitor Android releases to the private repository `talha252/luxsin-x8` on `main`. Publish each signed release as part of the same task once its checks pass. Do not wait for a separate version or digest approval. Respect any later instruction to hold a release. This applies only to X8 Monitor. Never publish X8 firmware, private signing material, credentials, device records or development test builds under this authorization.

- Use the exact signed release that passed the checks. Record the version and SHA-256 in the build report. If a rebuild changes the digest, run the checks again and refresh the report.
- Verify the destination is still private. Compare the current remote feed and immutable APK names. Check the app signature, package, assets and version with `android/prepare_update.py`, passing the verified build report digest in `--approved-sha256` and a short release summary in `--notes`. The manifest `android/approved.json` records the exact candidate for automatic validation.
- Commit the reviewed source, the versioned APK in `distribution/android` and `android/approved.json` to the private main branch. The approved-build workflow handles feed promotion. Check the run and verify the remote result. If the workflow cannot run, execute `android/publish_approved.py` locally against the current feed and publish the validated feed and APK through the private GitHub connector. Never override a failed validation. Never force-push or remove the APK that `stable.json` points to. Superseded APKs may be deleted because Git history keeps them.
- Retrieve the remote `stable.json` and its versioned APK from main and verify the downloaded bytes with the Android feed reader and signing checks described in [the update guide](android/docs/updates.md). Report any failure and distinguish repository verification from phone installation.

## GitHub-only delivery

- Deliver Android releases through this private GitHub feed. Do not attach APKs in chat, upload a separate copy or direct the owner to sideload them. Link to the repository and verification run and give the in-app update step.
- Distinguish built, published and installed. A local build or a GitHub source commit alone never establishes publication. After verification, record the release and evidence in [CHANGELOG.md](CHANGELOG.md) and refresh the [roadmap](ROADMAP.md). Report installation only with device evidence.
