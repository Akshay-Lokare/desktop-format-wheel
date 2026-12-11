# Wheel

Radial conversion wheel — **Neutralinojs** + Vite + React + TypeScript.

Runs on **Windows, macOS, and Linux** (Neutralinojs cross-platform binaries).

**User guide:** [HOW_TO_USE.md](./HOW_TO_USE.md) — what Wheel is and how to use it on Windows.

## Prerequisites

- [Node.js](https://nodejs.org/) 18+

No Rust required.

## First-time setup

```bash
npm install
npm run neu:update
```

`neu:update` downloads the Neutralinojs platform binaries into `bin/`.

## Development

```bash
npm run dev
```

Dev rebuilds `dist/` on save and runs Neutralino from **`/dist/`** (avoids `neu run` + localhost, which often caused **exit 150** on Windows).

The wheel stays out of sight until you drag a file and hold **Shift**. **Esc** cancels. After UI changes wait for `vite build --watch` to finish, then restart.

### Using it (Windows)

1. In **File Explorer or on the Desktop**, start dragging a file (PDF, image, or text file).
2. While still holding the mouse button, **hold Shift**. The wheel appears under the cursor.
3. Move onto a format petal (it turns orange, the hub shows the format) and **release the mouse**.
4. The converted file is created **next to the original**. Originals are never overwritten (`name (1).ext` is used if needed).

| Source | Petals |
|---|---|
| Image (jpg/png/webp/avif/heic/bmp/tiff/gif) | the other 8 of JPG PNG WEBP HEIC TIFF AVIF BMP PDF DOCX |
| PDF | DOCX, JPG, PNG, TXT |
| txt/md/csv/log | DOCX, PDF |

HEIC *export* is not available yet (HEIC input works).

### If Neutralino still exits immediately

1. Run `npm run neu:update`.
2. Install [WebView2 Runtime](https://developer.microsoft.com/en-us/microsoft-edge/webview2/).
3. Check `.tmp/drag-shift.log` while shift-dragging (extension logging) and `neutralinojs.log` (app logging).

Dev only: start with `WHEEL_DEBUG=1` and write `.tmp/debug-event.json` (`{"event":"wheelShow","data":{}}`) to inject events without dragging.
## Production build

```bash
npm run build
```

Output bundle under `dist/`; packaged app via `neu build` (see [Neutralinojs docs](https://neutralino.js.org/docs)).

## v0.1

- **Windows:** drag + **Shift** shows the glass wheel at the cursor
- Transparent, borderless, always-on-top while dragging
- **8 format slices** (placeholder conversion on drop)

See [OVERVIEW.md](./OVERVIEW.md) for the full product plan (stack sections may still mention Tauri — migration in progress).