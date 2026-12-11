import type { CSSProperties } from "react";
import type { WheelSlice } from "../../types/wheel";
import { polar, sectorPath } from "./wheelMath";
import "./Wheel.css";

export const WHEEL_SIZE = 320;
const C = WHEEL_SIZE / 2;
const GLASS_R = 152;
const PETAL_IN = 62;
const PETAL_OUT = 136;
/** Hover hit area: hub edge → a little beyond the glass rim. */
export const HUB_R = 56;
export const HIT_OUTER_R = 164;

const GAP = 5;
const ROUND = 6; // visual corner radius, produced by a round-joined stroke

type WheelProps = {
  slices: WheelSlice[];
  hovered: number | null;
  /** Shown in the hub while no petal is hovered (source format). */
  idleLabel: string;
  /** Changes every time the wheel pops up, to replay the entrance animation. */
  openKey: number;
  busy?: boolean;
};

export function Wheel({ slices, hovered, idleLabel, openKey, busy }: WheelProps) {
  const n = slices.length;
  const step = (Math.PI * 2) / Math.max(n, 1);
  const midR = (PETAL_IN + PETAL_OUT) / 2;
  const inset = (GAP / 2 + ROUND) / midR;
  const hubText = hovered !== null && slices[hovered] ? slices[hovered].label : idleLabel;

  return (
    <div className="wheel-stage">
      <div key={openKey} className="wheel-pop">
        <svg
          className="wheel-svg"
          width={WHEEL_SIZE}
          height={WHEEL_SIZE}
          viewBox={`0 0 ${WHEEL_SIZE} ${WHEEL_SIZE}`}
          aria-label="Conversion wheel"
        >
          <defs>
            <radialGradient id="glassFill" cx="50%" cy="38%" r="70%">
              <stop offset="0%" stopColor="#fff3e4" stopOpacity="0.62" />
              <stop offset="100%" stopColor="#ffd9b8" stopOpacity="0.42" />
            </radialGradient>
            <linearGradient id="petalIdle" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffe3c4" />
              <stop offset="100%" stopColor="#f8c995" />
            </linearGradient>
            <linearGradient id="petalHot" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f2692f" />
              <stop offset="100%" stopColor="#d9430f" />
            </linearGradient>
            <linearGradient id="pill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffd9b0" />
              <stop offset="100%" stopColor="#f6b87a" />
            </linearGradient>
            <filter id="softShadow" x="-30%" y="-30%" width="160%" height="160%">
              <feDropShadow dx="0" dy="2" stdDeviation="2.4" floodColor="#7a3b10" floodOpacity="0.28" />
            </filter>
            <filter id="hotShadow" x="-30%" y="-30%" width="160%" height="160%">
              <feDropShadow dx="0" dy="3" stdDeviation="4" floodColor="#a52a00" floodOpacity="0.5" />
            </filter>
          </defs>

          {/* frosted glass disc */}
          <circle
            cx={C}
            cy={C}
            r={GLASS_R}
            fill="url(#glassFill)"
            stroke="rgba(255,255,255,0.7)"
            strokeWidth={2}
            filter="url(#softShadow)"
          />
          <circle
            cx={C}
            cy={C}
            r={GLASS_R - 5}
            fill="none"
            stroke="rgba(255,255,255,0.28)"
            strokeWidth={1}
          />

          {/* petals */}
          {slices.map((slice, i) => {
            const centre = i * step;
            const d = sectorPath(
              C,
              C,
              PETAL_IN + ROUND,
              PETAL_OUT - ROUND,
              centre - step / 2 + inset,
              centre + step / 2 - inset,
            );
            const active = hovered === i;
            const push = polar(0, 0, active ? 4 : 0, centre);
            const label = polar(C, C, midR, centre);
            const style: CSSProperties = {
              transform: `translate(${push.x}px, ${push.y}px)`,
            };
            return (
              <g key={slice.id} className="wheel-petal" style={style}>
                <path
                  d={d}
                  fill={active ? "#e5521e" : "#fbd3a6"}
                  stroke={active ? "#e5521e" : "#fbd3a6"}
                  strokeWidth={ROUND * 2}
                  strokeLinejoin="round"
                  filter={active ? "url(#hotShadow)" : undefined}
                />
                <text
                  className={`wheel-label ${active ? "wheel-label--hot" : ""}`}
                  x={label.x}
                  y={label.y}
                  dy="0.35em"
                >
                  {slice.label}
                </text>
              </g>
            );
          })}

          {/* hub */}
          <circle
            cx={C}
            cy={C}
            r={HUB_R - 4}
            fill="rgba(150, 82, 30, 0.42)"
            stroke="rgba(255,255,255,0.35)"
            strokeWidth={1.5}
          />
          <circle
            cx={C}
            cy={C}
            r={HUB_R - 14}
            fill="rgba(110, 54, 14, 0.28)"
          />
          <rect
            x={C - 31}
            y={C - 15}
            width={62}
            height={30}
            rx={15}
            fill="url(#pill)"
            stroke="rgba(255,255,255,0.7)"
            strokeWidth={1}
            filter="url(#softShadow)"
          />
          <text className="wheel-hub-label" x={C} y={C} dy="0.35em">
            {busy ? "…" : hubText}
          </text>
        </svg>
      </div>
    </div>
  );
}
