import { extensions, os } from "@neutralinojs/lib";
import { HIT_OUTER_R, HUB_R } from "../components/Wheel/Wheel";
import { sliceIndexAt } from "../components/Wheel/wheelMath";
import { baseName, categoryOf, hubLabelFor, slicesFor } from "./formats";
import { isNeutralinoApp } from "./neutralino";
import {
  dlog,
  fitWindowToWheel,
  hideWheel,
  mousePosition,
  showWheelCentered,
  type WheelAnchor,
} from "./wheelWindow";
import type { WheelSlice } from "../types/wheel";

const EXTENSION_ID = "com.wheel.hotkeys";

export type WheelSession = {
  slices: WheelSlice[];
  hovered: number | null;
  idleLabel: string;
  openKey: number;
  busy: boolean;
};

const EMPTY: WheelSession = {
  slices: [],
  hovered: null,
  idleLabel: "···",
  openKey: 0,
  busy: false,
};

type ConvertResult = {
  requestId: string;
  ok: boolean;
  outputs: string[];
  error: string | null;
};

type Listener = (session: WheelSession) => void;

let started = false;
let session: WheelSession = EMPTY;
const listeners = new Set<Listener>();

let anchor: WheelAnchor | null = null;
let pollId: number | null = null;
let hovered: number | null = null;
let slices: WheelSlice[] = [];
let files: string[] = [];
let visible = false;
let openKey = 0;
const pending = new Map<string, (r: ConvertResult) => void>();

function emit(next: WheelSession) {
  session = next;
  for (const fn of listeners) fn(session);
}

function payload<T>(evt: Event): T {
  const detail = (evt as CustomEvent).detail;
  return (detail && typeof detail === "object" && "data" in detail
    ? (detail as { data: T }).data
    : detail) as T;
}

function notify(title: string, body: string) {
  void os.showNotification(title, body).catch(() => undefined);
}

function stopPolling() {
  if (pollId !== null) {
    window.clearInterval(pollId);
    pollId = null;
  }
}

function startPolling() {
  stopPolling();
  let busy = false;
  pollId = window.setInterval(async () => {
    if (busy || !anchor || !visible) return;
    busy = true;
    try {
      const m = await mousePosition();
      const dx = (m.x - anchor.cx) / anchor.scale;
      const dy = (m.y - anchor.cy) / anchor.scale;
      const idx = sliceIndexAt(dx, dy, HUB_R, HIT_OUTER_R, slices.length);
      if (idx !== hovered) {
        hovered = idx;
        emit({ ...session, hovered: idx });
      }
    } catch {
      /* ignore */
    } finally {
      busy = false;
    }
  }, 16);
}

async function close() {
  stopPolling();
  visible = false;
  hovered = null;
  slices = [];
  files = [];
  await hideWheel();
  emit(EMPTY);
}

async function onShow(evt: Event) {
  const pos = payload<{ x?: number; y?: number }>(evt);
  dlog(`event wheelShow detail=${JSON.stringify(pos)}`);
  slices = [];
  files = [];
  hovered = null;
  openKey += 1;
  emit({ ...EMPTY, openKey });
  try {
    const x = typeof pos.x === "number" ? pos.x : (await mousePosition()).x;
    const y = typeof pos.y === "number" ? pos.y : (await mousePosition()).y;
    anchor = await showWheelCentered(x, y);
    dlog(
      `show at ${x},${y} anchor=${JSON.stringify(anchor)} inner=${window.innerWidth}x${window.innerHeight}`,
    );
    visible = true;
    startPolling();
  } catch (err) {
    dlog(`show wheel failed: ${String(err)}`);
  }
}

async function onFiles(evt: Event) {
  const { files: paths = [] } = payload<{ files?: string[] }>(evt);
  dlog(`files ${JSON.stringify(paths)} visible=${visible}`);
  if (!visible) return;
  const supported = paths.filter((f) => categoryOf(f) !== null);
  if (supported.length === 0) {
    await close();
    notify("Wheel", "Nothing here can be converted yet.");
    return;
  }
  const first = supported[0];
  const group = categoryOf(first);
  files = supported.filter((f) => categoryOf(f) === group);
  slices = slicesFor(first);
  emit({
    ...session,
    slices,
    idleLabel: hubLabelFor(first),
  });
}

async function runConversion(paths: string[], slice: WheelSlice) {
  const requestId = crypto.randomUUID();
  const result = new Promise<ConvertResult>((resolve) => {
    pending.set(requestId, resolve);
    window.setTimeout(
      () => resolve({ requestId, ok: false, outputs: [], error: "Timed out" }),
      180_000,
    );
  });
  try {
    await extensions.dispatch(EXTENSION_ID, "convert", {
      requestId,
      files: paths,
      target: slice.target,
    });
  } catch (err) {
    pending.delete(requestId);
    notify("Wheel", `Could not start conversion: ${String(err)}`);
    return;
  }
  const r = await result;
  pending.delete(requestId);
  if (r.ok) {
    const names = r.outputs.map(baseName);
    notify(
      `Converted to ${slice.label}`,
      names.length === 1 ? names[0] : `${names.length} files created`,
    );
  } else {
    notify(`${slice.label} conversion failed`, r.error ?? "Unknown error");
  }
}

async function onDrop() {
  const index = hovered;
  const slice = index !== null ? slices[index] : undefined;
  const paths = files;
  await close();
  if (!slice || paths.length === 0) return;
  void runConversion(paths, slice);
}

function onResult(evt: Event) {
  const data = payload<ConvertResult>(evt);
  pending.get(data.requestId)?.(data);
}

const onKeyDown = (e: KeyboardEvent) => {
  if (e.key === "Escape") void close();
};

function listen(name: string, fn: (e: Event) => void) {
  window.addEventListener(name, fn);
}

/** Register extension listeners once, before React mounts. */
export async function startWheelController(): Promise<void> {
  if (!isNeutralinoApp() || started) return;
  started = true;

  listen("wheelShow", (e) => void onShow(e));
  listen("wheelFiles", (e) => void onFiles(e));
  listen("wheelDrop", () => void onDrop());
  listen("wheelHide", () => void close());
  listen("convertResult", onResult);

  await fitWindowToWheel();
  await hideWheel();
  document.addEventListener("keydown", onKeyDown);
  dlog(
    `wheelController ready dpr=${window.devicePixelRatio} inner=${window.innerWidth}x${window.innerHeight}`,
  );
}

export function getWheelSession(): WheelSession {
  return session;
}

export function subscribeWheelSession(fn: Listener): () => void {
  listeners.add(fn);
  fn(session);
  return () => listeners.delete(fn);
}