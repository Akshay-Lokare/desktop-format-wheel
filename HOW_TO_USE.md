# Wheel — how to use it

## What is Wheel?

**Wheel** is a small desktop utility for **Windows** (for now) that turns everyday file dragging into a quick **format picker**. Inspired by the interaction in `idea_video.mp4`: you drag a file from Explorer, hold **Shift**, and a **frosted-glass radial menu** appears at the cursor. Move over a format, release the mouse, and Wheel writes a **new file next to the original**.

Everything runs **on your machine**. Wheel does **not** upload files or overwrite your originals. If `photo.png` already exists, the new file is saved as `photo (1).png`, and so on.

The app stays in the background while `npm run dev` (or a future packaged build) is running. There is no taskbar icon until the wheel is shown.

---

## Before you start

1. Install [Node.js](https://nodejs.org/) 18 or newer.
2. In the project folder, run once:

   ```bash
   npm install
   npm run neu:update
   ```

3. Start the app:

   ```bash
   npm run dev
   ```

   Leave that terminal open. Wait until you see Neutralino start and a line like `wheelController ready` in `neutralinojs.log` (optional check).

You also need the **WebView2 Runtime** (usually already on Windows 10/11). If the app exits immediately, see [Troubleshooting](#troubleshooting).

---

## Using Wheel (Windows)

Works when the drag **starts** in **File Explorer** or on the **Desktop** (for example your `Pictures\Screenshots` folder). It does **not** work if you start dragging from a browser tab or most other apps.

1. **Select and drag** a file with the left mouse button (keep the button held).
2. Move the mouse a short distance so Explorer is clearly in “drag” mode.
3. While **still holding** the mouse button, press and **hold Shift**. The wheel should appear centered on the cursor.
4. Move the pointer over a **petal** (it turns **orange**; the center pill shows that format).
5. **Release the mouse** on that petal to convert.

**Cancel**

- Press **Esc**, or release the mouse without landing on a petal.

**Tips**

- Keep **both** the mouse button and Shift held until the wheel is visible; releasing Shift too early used to dismiss the wheel quickly.
- Use **one file** at a time for predictable results. Multi-select may pass several paths; Wheel groups by type and uses the first supported file’s menu.
- After changing the code, wait for `vite build --watch` to finish, then restart `npm run dev` so the extension and UI stay in sync.

---

## What you can convert

| You drag | Wheel offers |
|----------|----------------|
| **Image** — jpg, jpeg, png, webp, avif, heic, heif, bmp, tif, tiff, gif | Up to **8** other targets among: JPG, PNG, WEBP, HEIC, TIFF, AVIF, BMP, PDF, DOCX (your current format is omitted) |
| **PDF** | DOCX, JPG, PNG, TXT |
| **Text** — txt, md, csv, log | DOCX, PDF |

**Notes**

- **HEIC export** is not supported yet (opening HEIC and converting *to* other formats works).
- PDF → JPG/PNG renders pages as images. PDF → TXT/DOCX extracts text (layout may be imperfect).
- Image → DOCX embeds the image in a simple Word document.

Output files are created in the **same folder** as the source file.

---

## Troubleshooting

| Symptom | What to check |
|---------|----------------|
| Nothing appears when you Shift+drag | Is `npm run dev` still running? End stray `neutralino-win_x64.exe` in Task Manager and run `npm run dev` again. |
| Extension sees the drag but no wheel | Open `neutralinojs.log` — you should see `event wheelShow` and `show at …` when you hold Shift. If only `.tmp/drag-shift.log` has `wheelShow`, restart dev. |
| App exits right away | Run `npm run neu:update` and install [WebView2](https://developer.microsoft.com/en-us/microsoft-edge/webview2/). |
| `index.html` load errors | Let the first Vite build finish before Neutralino starts; restart `npm run dev`. |

**Log files**

- `.tmp/drag-shift.log` — extension (Shift+drag detection, file paths).
- `neutralinojs.log` — app (wheel show/hide, conversions).

---

## More for developers

- **[README.md](./README.md)** — setup, build, dev workflow.
- **[OVERVIEW.md](./OVERVIEW.md)** — product vision and roadmap.
- **`todo.txt`** — what’s done and what’s planned (e.g. Crop / Add Background modals from the video).