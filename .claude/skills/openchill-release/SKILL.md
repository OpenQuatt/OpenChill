---
name: openchill-release
description: Prepare, publish or fix an OpenChill firmware release (version bump, Dutch release notes in docs/releases/vX.Y.Z.md, tag, Release workflow, manifest check), or rewrite the notes of an existing release. Use when the user asks to "release maken", "nieuwe versie", "taggen", "release notes" or similar for OpenChill.
argument-hint: "[release|notes] [vX.Y.Z]"
---

# OpenChill release

The procedure and the release-notes guidelines live in [`docs/releasing.md`](../../../docs/releasing.md); read it first and follow it. Do not copy it here.

- Commit straight to `main` (no branches or PRs in this repo).
- Pushing to `main`, pushing a tag and editing a published release are public: confirm the version and the notes with the user before each.
- Write the notes in Dutch in `docs/releases/vX.Y.Z.md`, with the previous release's notes as the model for tone and layout. Commit them together with the version bump; CI fails without them.
- Wait for the Release workflow with a background `gh run watch <id> --exit-status`, then check the assets, the manifest at `releases/latest/download/openchill-printplaat.manifest.json` (`openchill.manifest.json` must still say 0.4.8) and the release text.
- Keep material that does not come from our own measurements out of the notes and the repo.
- Report to the user in Dutch.
