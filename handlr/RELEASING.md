# Handlr release preparation

The current public packaging target is Apple Silicon macOS. No command below
publishes a GitHub release or creates a tag. Only Kyle releases the app.

From `handlr/`:

```sh
npm run release:check
npm run release:prepare
```

The first command audits production defaults and rejects retired demo sources.
The second builds an optimized binary, records its source fingerprint and build
identity, and packages an ad-hoc-signed local review candidate under `dist/public/`.
The packager rejects mismatched sources, binary identity or version. It derives
bundle versions from Cargo.toml, uses Handlr artwork and includes checksums.
It never copies a developer's app home or private launch plist.

A candidate is **not a full public release**. `release-readiness.json` explicitly
records that Developer ID signing and notarization remain outstanding. Before
publishing, Kyle must choose the release version, write its changelog, complete
CI and fresh-install/upgrade/visual acceptance, sign and notarize the macOS app,
and then create the release tag. Windows/Linux distribution acceptance is separate.
Existing upstream publishing remains restricted to the upstream repository.

## Defaults and settings

Spaces, Agents, Files, Changes, Machines and Layouts start enabled. They are
not locked on: users may hide panels or choose another layout. Tabs and Pane
remain part of the initial terminal layout. Optional tools start off.

App-wide finish and header controls live in Settings → Handlr. Click a mod in
Settings → Mods to open its own page. Layouts owns arrangement preferences,
Machines owns Core-session preferences, and Tabs owns its window-bar options.
Declarations live alongside each mod in `mod.json`.

## Development builds

`npm run dev:build` and `npm run dev:install` retain the local Handlr Dev workflow.
The older `release` and `install:release` scripts remain development aliases for
compatibility; use `release:prepare` for a public candidate. Do not install a
candidate over someone else's running app or stop an unrelated Core session.
