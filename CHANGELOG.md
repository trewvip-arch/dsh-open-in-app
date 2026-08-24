# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.2] - 2026-08-21

### Changed
- Documentation is now bilingual: `README.md` is the Chinese default, the
  English version lives in `README.en.md`, and a `README.i18n.yaml` records the
  bilingual pair. The README also gained a screenshot of the picker menu and
  install instructions for the published npm package
  (`dsh plugin --profile web add dsh-open-in-app`).
- The screenshot (`art/open-in-app.png`) is now included in the published
  tarball so the README image renders on the npm registry page.

## [0.1.1] - 2026-08-20

### Added
- App display icons in the open-in-app menu: per-app icons resolved best-effort
  per platform — macOS `.icns` → 32px PNG via `sips` (with a `qlmanage`
  fallback for bundles without an icns), Windows embedded exe icons via
  PowerShell `ExtractAssociatedIcon`, Linux freedesktop `Icon=` resolution
  (absolute path, hicolor theme, scalable svg, pixmaps) — delivered as
  `data:` URLs and cached per source path + mtime.
- The "System default app" menu row now shows the default folder handler's
  real icon (Finder on macOS, File Explorer on Windows, the `xdg-mime` default
  file manager on Linux), falling back to a folder glyph when unresolvable.
- The last app chosen for a workspace is remembered (per `cwd`, in
  `localStorage`): the menu pins it under a "Last used" heading at the top,
  and the folder button opens with it and shows its icon — falling back to
  the default editor when nothing was chosen yet.

### Fixed
- Bundles that ship multiple icns files (e.g. Zed.app with both `Zed.icns` and
  `Document.icns`) now resolve the icns named after the app itself instead of
  the file-type icon that sorts first alphabetically.

### Changed
- The header control is styled as a pill capsule matching the "Session log"
  header button (32px, 1px border, 18px radius, hover fill), with a hairline
  divider between the folder button and the chevron.

## [0.1.0] - 2026-08-20

### Added
- Initial release: Codex-style split control in the session header's utility
  row (top-right of the chat window).
  - One-click **folder button** opens the workspace in the default editor
    (`EDITOR_PRIORITY`: VS Code → Cursor → Windsurf → Zed → …), falling back
    to the system default.
  - **Chevron menu**: "System default app" entry plus a curated whitelist of
    terminals and IDEs/editors, grouped under "Terminals" and "Editors & IDEs".
  - Per-platform opening: macOS `open -a`, Windows `cmd /c start`, Linux
    `gtk-launch` (with `xdg-open` fallback).
  - Host half: a Cordis plugin registering the Typert Remote service
    `openInApp` (`listApps` / `openWith` / `openDefault` /
    `openDefaultEditor`); client half: a `dsh.client` web module mounting the
    endpoints via `ctx.remote.$mount(...)` and registering the header-utility
    entry through the documented non-strict store access.
  - No build step — `lib/` is shipped as-is. Install with
    `dsh plugin --profile web add ./dsh-open-in-app`.
