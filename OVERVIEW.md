# Conversion Wheel — Product Overview

A pre-build reference for what the app does, how it works, what it excludes, and the technology stack. Aligned with: **radial wheel as primary UI**, **Neutralinojs + TypeScript**, **never modify original files**.

---

## Why Neutralinojs (short)

**Neutralinojs** ships a small native binary + system webview — **no Rust**, no bundled Chromium (unlike Electron). **Windows, macOS, and Linux** from one web UI codebase.

| | |
|--|--|
| **Pros** | TypeScript-only app layer, tiny footprint vs Electron, cross-platform |
| **Cons** | Smaller ecosystem than Electron/Tauri; some desktop APIs need extensions or extra wiring |
| **One line** | Lightweight multi-OS shell with React for the wheel; conversions later via Node extensions or native modules as needed |

---

## What the app is

A **small desktop utility** that lives in the **system tray** and opens a **circular action wheel** over the desktop. Each slice is a **conversion preset** (for example PNG→JPG, images→PDF, pack into ZIP).

**Motto in practice:** convert files from one format to another **entirely on the user’s machine**, in a way that is **easy to use**, **light on disk and RAM**, and **safe** in the sense that **original files are never modified or overwritten**.

---

## Tech stack

| Layer | Technology | Role |
|--------|------------|------|
| Desktop shell | **Neutralinojs** | Installable app, native window, system webview |
| UI | **Vite + React + TypeScript** | Wheel, file summary, settings, error display |
| Wheel rendering | **SVG** (React) | Draw slices; hover and click by angle |
| Conversions (planned) | **Extensions / Node** or bundled tooling | Decode, transform, encode, ZIP, PDF — not in v1 placeholders |
| Configuration | **JSON** | Hotkey, slice order and labels (planned) |
| Targets | **Windows, macOS, Linux** | `neu build` per platform |

### Intentionally avoided in v1

- **Rust / Tauri**
- **Electron** (heavier than Neutralino for a tray-style utility)
- **ImageMagick / FFmpeg** on user-controlled strings without hardening

---

## Architecture

```mermaid
flowchart TB
  subgraph frontend [Frontend_React_TS]
    Wheel[Wheel_UI]
  end
  subgraph backend [Neutralino_extensions_TS]
    Jobs[jobs_image_pdf_zip]
    Security[path_and_size_checks]
  end
  subgraph os [OS]
    FS[Filesystem]
  end
  Wheel -->|API_events| Jobs
  Jobs --> Security
  Security --> FS
```

- **Frontend:** wheel, file summary, results only.
- **Native layer:** Neutralino window, filesystem, dialogs; conversions in extensions or TS modules (planned).

---

## User flow

```mermaid
flowchart LR
  summon[Summon_wheel]
  attach[Attach_files]
  pick[Pick_slice]
  run[Native_layer_converts]
  output[New_files_only]

  summon --> attach --> pick --> run --> output
```

1. **Summon** — Global shortcut (e.g. `Ctrl+Shift+W`) or tray **Open wheel**.
2. **Attach files** — Multi-select file dialog and/or drag-and-drop on the overlay.
3. **Output location** — Default: same folder as the first file (or suffix/subfolder); **center hub** opens a folder picker.
4. **Pick a slice** — Hover highlights a segment; click runs that conversion.
5. **Result** — New files written; UI shows success, partial success, or per-file errors. **Inputs are read-only.**

```mermaid
sequenceDiagram
  participant User
  participant Overlay as Wheel_UI_TypeScript
  participant Core as Neutralino
  participant FS as Local_Filesystem

  User->>Overlay: Open_app
  User->>Overlay: Select_or_drop_files
  User->>Overlay: Click_wheel_slice
  Overlay->>Core: run_job_placeholder
  Core->>FS: Read_inputs_only
  Core->>FS: Write_new_outputs_atomic
  Core->>Overlay: written_paths_and_errors
  Overlay->>User: Summary_and_optional_toast
```

---

## What the app will do (v1)

### Shell and experience

- Installable app; **system tray** icon; quit from tray or settings.
- **Frameless, transparent, always-on-top** overlay for the wheel.
- **Configurable global hotkey** (stored in config).
- **Center hub**: file count and truncated first filename; click to change output directory.
- **Batch processing** with **partial success** (per-file errors collected, not silent failure).
- Optional **desktop notification** when a job finishes.

### Planned wheel slices (defaults)

| Slice | Inputs | Output | User-facing notes |
|-------|--------|--------|-------------------|
| PNG → JPG | PNG images | New `.jpg` per file | Lossy; transparency removed — tooltip warns |
| JPG → PNG | JPEG images | New `.png` per file | Does not restore quality lost in source JPEG |
| WebP → PNG | WebP images | New `.png` per file | If WebP enabled in `image` crate |
| Images → PDF | One or more images | **Single new PDF** | One image per page; scaled to fit A4/Letter preset |
| Files → ZIP | Any selected files | **One new `.zip`** | Basenames inside archive; deflate compression |
| Settings | — | Opens settings UI | Hotkey, defaults, about/privacy note |

Sub-wheels (nested rings) and user-defined slices are **post–v1** unless scope changes.

### Safety and metadata policy

**Agreed rule: copy-only originals**

- **Never overwrite** or in-place replace input files.
- Outputs use new names in the chosen directory (suffix, timestamp, or format extension as appropriate).
- **Write pattern:** temp file → **rename** to final name when complete.
- **EXIF / metadata:** copied **when technically possible** for the target format; lossy cases **disclosed in UI** (tooltips).
- **Validation:** canonical paths; reject path traversal; **size limits** (e.g. ~100 MB per file, ~500 MB per job).
- **Images:** verify by decode, not file extension alone.

### Security and privacy

- **100% local processing** in v1 — no cloud upload, accounts, or telemetry.
- **Filesystem** access only via Neutralino APIs for user-selected paths (planned).
- **No arbitrary command execution** from user-defined strings in v1.

### Platforms

- **Windows:** primary ship target; WebView2 noted in README if not bundled.
- **macOS / Linux:** same codebase; builds on target OS; document known limits (e.g. Wayland global shortcuts on Linux).

---

## How each action is performed (implementation)

All jobs share: validate paths → read inputs → process → write new files → return `{ written[], errors[] }` (planned).

### Image format conversion (PNG ↔ JPG, WebP → PNG)

1. Validate each path (exists, size cap, allowed for job).
2. Read from disk (inputs not opened for write).
3. Parse EXIF from source when present.
4. Decode with `image`; encode to target format.
5. Re-embed EXIF on outputs that support it.
6. Write via temp + rename; batch continues on per-file failure.

### Images → PDF

1. Validate all paths as decodable images.
2. Create one PDF; one image per page, scaled to A4/Letter.
3. Write single new PDF; source images unchanged.

### Files → ZIP

1. Validate paths and total job size.
2. Create new ZIP; add each file by basename (read-only).
3. Deflate compression; inputs never modified.

### Future slices

New capability = job module + wheel slice ID + config entry + tooltip.

---

## What the app will not do (v1)

### Product / features

| Excluded | Reason |
|----------|--------|
| Cloud conversion or sync | Local-first trust model |
| User accounts or login | Unnecessary complexity |
| Telemetry / analytics | Privacy by default |
| Modify, delete, or replace originals | Core safety promise |
| Video, audio, heavy document pipelines | Out of scope |
| PDF → images, OCR, Office ↔ PDF | Later slices + dependencies |
| Nested sub-wheels | Phase 2 UX |
| User-defined scripts or shell commands | Security |
| Built-in editor (crop, filters) | Converter, not an editor |

### Technical limits

- **Lossy conversions** change pixel data; originals stay intact on disk.
- **Some metadata** cannot transfer across all format pairs.
- **Linux Wayland:** global hotkeys may be less reliable than on X11 or Windows.
- **Exotic formats** may lag what Sharp/ImageMagick can do — v1 stays mainstream images + ZIP + simple PDF.

---

## Lightweight and multi-OS strategy

- **Neutralinojs** over Electron: smaller binary, system webview, TypeScript-only app code.
- One overlay window (+ settings route); avoid heavy UI frameworks unless needed.
- **Windows first**; **GitHub Actions** (or similar) for macOS and Linux artifacts after MVP.

---

## Repository shape (planned)

```
wheel/
  neutralino.config.json
  scripts/dev.mjs
  src/                      # React UI
    components/Wheel/
    native/
    types/
  dist/                     # Vite build → Neutralino resources
  bin/                      # Neutralino binaries (neu update)
  OVERVIEW.md
  README.md
```

---

## Implementation phases (high level)

| Phase | Focus |
|-------|--------|
| A | Neutralino + React scaffold; overlay wheel UI |
| B | File dialog, drag-drop, output picker, JSON config |
| C | Conversion jobs wired to wheel slices (image, PDF, ZIP) |
| D | Error UI, tooltips, Windows installer, README |
| E | macOS/Linux CI builds and platform notes |

---

## Success criteria (v1)

- User can summon the wheel, attach files, pick a slice, and receive **new output files** with **inputs unchanged**.
- App feels **small** compared to typical Electron utilities.
- Adding a conversion type is **localized** (job + slice + config) without rewriting the app core.

---

## Document history

| Date | Change |
|------|--------|
| Initial | Tauri + Rust (scaffold reverted) |
| Current | **Neutralinojs + React + TypeScript** — 4 placeholder wheel slices |