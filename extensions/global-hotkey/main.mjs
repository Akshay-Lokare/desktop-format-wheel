import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  unlinkSync,
} from "node:fs";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { platform } from "node:os";
import WebSocket from "ws";
import { categoryOf, convertFile } from "./convert.mjs";
import { selectedExplorerFiles } from "./explorer.mjs";

const require = createRequire(import.meta.url);

const LOG_PATH = ".tmp/drag-shift.log";

function log(msg) {
  try {
    mkdirSync(".tmp", { recursive: true });
    appendFileSync(LOG_PATH, `${new Date().toISOString()} ${msg}\n`);
  } catch {
    /* ignore */
  }
}

/** @type {WebSocket | null} */
let ws = null;
/** @type {string} */
let accessToken = "";

const DRAG_THRESHOLD_PX = 8;
const POLL_MS = 16;
const EXPLORER_CLASSES = new Set([
  "CabinetWClass",
  "ExploreWClass",
  "Progman",
  "WorkerW",
]);

async function readBootstrap() {
  const chunks = [];
  for await (const chunk of process.stdin) {
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) throw new Error("No bootstrap JSON on stdin");
  return JSON.parse(raw);
}

function send(method, data = {}) {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  ws.send(
    JSON.stringify({
      id: randomUUID(),
      method,
      accessToken,
      data,
    }),
  );
}

/** Extension → app events must use app.broadcast (see Neutralino extension docs). */
function broadcast(event, data = {}) {
  send("app.broadcast", { event, data });
}

let monitorStarted = false;

function startWindowsDragShiftMonitor() {
  if (monitorStarted) return;
  monitorStarted = true;

  const koffi = require("koffi");
  const user32 = koffi.load("user32.dll");

  const POINT = koffi.struct("POINT", { x: "long", y: "long" });
  const GetCursorPos = user32.func("bool GetCursorPos(_Out_ POINT *lpPoint)");
  const GetAsyncKeyState = user32.func("short GetAsyncKeyState(int vKey)");
  const GetForegroundWindow = user32.func("intptr_t GetForegroundWindow()");
  const GetClassNameA = user32.func(
    "int GetClassNameA(intptr_t hWnd, void *buf, int max)",
  );

  const VK_LBUTTON = 0x01;
  const VK_SHIFT = 0x10;
  const VK_ESCAPE = 0x1b;

  const down = (vk) => (GetAsyncKeyState(vk) & 0x8000) !== 0;

  const foreground = () => {
    const hwnd = GetForegroundWindow();
    const buf = Buffer.alloc(256);
    const n = GetClassNameA(hwnd, buf, 256);
    return { hwnd, cls: buf.toString("latin1", 0, n) };
  };

  const point = {};
  let lmbWas = false;
  let explorerHwnd = 0;
  let originX = 0;
  let originY = 0;
  let dragging = false;
  let wheelShown = false;
  let cancelled = false;
  /** @type {Promise<string[]> | null} */
  let filesPromise = null;

  log("Windows drag+Shift monitor started");

  const publishFiles = (promise) => {
    void promise.then((files) => {
      log(`selection: ${JSON.stringify(files)}`);
      if (promise === filesPromise) broadcast("wheelFiles", { files });
    });
  };

  setInterval(() => {
    const lmb = down(VK_LBUTTON);
    const shift = down(VK_SHIFT);
    if (!GetCursorPos(point)) return;

    if (lmb && !lmbWas) {
      const fg = foreground();
      explorerHwnd = EXPLORER_CLASSES.has(fg.cls) ? fg.hwnd : 0;
      originX = point.x;
      originY = point.y;
      dragging = false;
      cancelled = false;
      filesPromise = null;
    }

    if (lmb && explorerHwnd) {
      if (
        !dragging &&
        Math.hypot(point.x - originX, point.y - originY) >= DRAG_THRESHOLD_PX
      ) {
        dragging = true;
        filesPromise = selectedExplorerFiles(explorerHwnd);
      }

      if (dragging && !cancelled) {
        if (down(VK_ESCAPE)) {
          cancelled = true;
          if (wheelShown) {
            wheelShown = false;
            log("wheelHide (esc)");
            broadcast("wheelHide", {});
          }
        } else if (shift && !wheelShown) {
          wheelShown = true;
          log(`wheelShow ${point.x},${point.y}`);
          broadcast("wheelShow", { x: point.x, y: point.y });
          if (filesPromise) publishFiles(filesPromise);
        }
        // Do not hide when Shift is released while LMB is still down — easy to tap Shift by accident.
      }
    }

    if (!lmb && lmbWas) {
      if (wheelShown) {
        log("wheelDrop");
        broadcast("wheelDrop", {});
      }
      wheelShown = false;
      dragging = false;
      explorerHwnd = 0;
    }

    lmbWas = lmb;
  }, POLL_MS);
}

/** Dev only (WHEEL_DEBUG=1): write .tmp/debug-event.json to inject an event into the app. */
function startDebugInjector() {
  if (process.env.WHEEL_DEBUG !== "1") return;
  const file = ".tmp/debug-event.json";
  setInterval(() => {
    try {
      if (!existsSync(file)) return;
      const { event, data } = JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
      unlinkSync(file);
      log(`debug inject ${event}`);
      broadcast(event, data ?? {});
    } catch (err) {
      log(`debug inject failed: ${err}`);
    }
  }, 150);
}

function startKeyboardFallback() {
  const { GlobalKeyboardListener } = require("node-global-key-listener");
  const listener = new GlobalKeyboardListener();
  let lastAt = 0;
  log("Keyboard fallback (Win/Cmd+Shift+W)");

  listener.addListener((e, down) => {
    const meta = down["LEFT META"] || down["RIGHT META"];
    const shift = down["LEFT SHIFT"] || down["RIGHT SHIFT"];
    if (e.state === "DOWN" && e.name === "W" && meta && shift) {
      const now = Date.now();
      if (now - lastAt < 400) return true;
      lastAt = now;
      broadcast("wheelToggle", {});
      return true;
    }
    return false;
  });
}

function startDragShiftMonitor() {
  if (platform() === "win32") {
    try {
      startWindowsDragShiftMonitor();
      return;
    } catch (err) {
      log(`Win monitor failed: ${err}`);
      console.error("Windows drag+Shift monitor failed:", err);
    }
  }
  startKeyboardFallback();
}

/** Frontend → extension: { requestId, files: string[], target: "jpg" } */
async function handleConvert({ requestId, files = [], target }) {
  const outputs = [];
  const errors = [];
  for (const file of files) {
    try {
      if (!categoryOf(file)) {
        errors.push(`Unsupported: ${file}`);
        continue;
      }
      outputs.push(...(await convertFile(file, target)));
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    }
  }
  log(`convert ${target} -> ${JSON.stringify({ outputs, errors })}`);
  broadcast("convertResult", {
    requestId,
    ok: errors.length === 0 && outputs.length > 0,
    outputs,
    error: errors[0] ?? null,
  });
}

function connectExtension({ nlPort, nlToken, nlConnectToken, nlExtensionId }) {
  accessToken = nlToken;
  const url = `ws://127.0.0.1:${nlPort}?extensionId=${nlExtensionId}&connectToken=${nlConnectToken}`;
  log(`Connecting ${url}`);
  ws = new WebSocket(url);

  ws.on("open", () => {
    log("WebSocket open");
    startDragShiftMonitor();
    startDebugInjector();
  });

  ws.on("message", (raw) => {
    try {
      const message = JSON.parse(raw.toString());
      if (message.event === "windowClose") {
        ws?.close();
        process.exit(0);
      }
      if (message.event === "convert") {
        void handleConvert(message.data ?? {});
      }
    } catch (err) {
      log(`message error: ${err}`);
    }
  });

  ws.on("close", () => {
    log("WebSocket closed");
    process.exit(0);
  });
  ws.on("error", (err) => {
    log(`WebSocket error: ${err}`);
    process.exit(1);
  });
}

readBootstrap()
  .then(connectExtension)
  .catch((err) => {
    log(`bootstrap failed: ${err}`);
    console.error("global-hotkey extension failed:", err);
    process.exit(1);
  });
