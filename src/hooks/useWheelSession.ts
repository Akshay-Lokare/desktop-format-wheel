import { useEffect, useState } from "react";
import { HIT_OUTER_R, HUB_R } from "../components/Wheel/Wheel";
import { sliceIndexAt } from "../components/Wheel/wheelMath";
import { hubLabelFor, slicesFor } from "../lib/formats";
import {
  getWheelSession,
  subscribeWheelSession,
  type WheelSession,
} from "../lib/wheelController";
import { isNeutralinoApp } from "../lib/neutralino";

export function useWheelSession(): WheelSession {
  const [session, setSession] = useState(getWheelSession);

  useEffect(() => {
    if (!isNeutralinoApp()) {
      const kind = new URLSearchParams(window.location.search).get("demo") ?? "jpg";
      const demoFile = `demo.${kind}`;
      const slices = slicesFor(demoFile);
      setSession({
        slices,
        hovered: null,
        idleLabel: hubLabelFor(demoFile),
        openKey: 1,
        busy: false,
      });
      const onMove = (e: MouseEvent) => {
        const dx = e.clientX - window.innerWidth / 2;
        const dy = e.clientY - window.innerHeight / 2;
        const idx = sliceIndexAt(dx, dy, HUB_R, HIT_OUTER_R, slices.length);
        setSession((s) => (s.hovered === idx ? s : { ...s, hovered: idx }));
      };
      window.addEventListener("mousemove", onMove);
      return () => window.removeEventListener("mousemove", onMove);
    }
    return subscribeWheelSession(setSession);
  }, []);

  return session;
}