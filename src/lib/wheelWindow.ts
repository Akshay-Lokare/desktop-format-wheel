import { computer, debug, window as nlWindow } from "@neutralinojs/lib";
import { isNeutralinoApp } from "./neutralino";

/** Logical wheel size in CSS pixels; the OS window is this × devicePixelRatio. */
export const WHEEL_CSS_SIZE = 320;

/**
 * "Hidden" = parked far off-screen but still shown. A truly hidden WebView2
 * window is suspended by Chromium and would never receive the drag events.
 */
const PARK = -20000;

export type WheelAnchor = {
  /** Window centre in Neutralino screen coordinates. */
  cx: number;
  cy: number;
  /** Neutralino window units per CSS pixel (DPI scale). */
  scale: number;
};

export function dlog(message: string): void {
  if (!isNeutralinoApp()) return;
  void debug.log(message).catch(() => undefined);
}

/** Neutralino sizes windows in physical pixels, so scale the CSS size by DPI. */
export async function fitWindowToWheel(): Promise<void> {
  const px = Math.round(WHEEL_CSS_SIZE * (window.devicePixelRatio || 1));
  await nlWindow.setSize({
    width: px,
    height: px,
    minWidth: px,
    minHeight: px,
    maxWidth: px,
    maxHeight: px,
  });
}

/** Park the window off-screen and make sure it is "visible" to the OS. */
export async function parkWheel(): Promise<void> {
  if (!isNeutralinoApp()) return;
  await nlWindow.move(PARK, PARK);
  if (!(await nlWindow.isVisible())) {
    await nlWindow.setAlwaysOnTop(true);
    await nlWindow.show();
  }
}

export async function mousePosition(): Promise<{ x: number; y: number }> {
  return computer.getMousePosition();
}

/** Centre the wheel window on a screen point. */
export async function showWheelCentered(x: number, y: number): Promise<WheelAnchor> {
  const rawSize = await nlWindow.getSize();
  const width = rawSize.width ?? 320;
  const height = rawSize.height ?? 320;
  const left = Math.round(x - width / 2);
  const top = Math.round(y - height / 2);
  await nlWindow.move(left, top);
  if (!(await nlWindow.isVisible())) {
    await nlWindow.setAlwaysOnTop(true);
    await nlWindow.show();
  }
  const scale = window.innerWidth > 0 ? width / window.innerWidth : 1;
  return { cx: left + width / 2, cy: top + height / 2, scale: scale || 1 };
}

export async function hideWheel(): Promise<void> {
  await parkWheel();
}
