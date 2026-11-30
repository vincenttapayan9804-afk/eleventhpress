"use client";

/**
 * 3D charts for /status. Loaded only on the client through ./status-charts.tsx
 * (next/dynamic, ssr: false) and wrapped in DataSceneGuard, so a device without
 * WebGL gets the plain chart with the same numbers instead.
 * Every bar is a real recorded check; days or hours with no check are drawn as
 * flat grey tiles, never as up or down.
 */
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Html, OrbitControls, RoundedBox } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import type * as THREE from "three";
import { sceneDpr } from "@/components/three-d/discipline-analytics-shared";
import type { HistorySummary } from "@/lib/status-history";
import { latencyColor, uptimeColor, NO_DATA, fmtDay } from "./status-colors";

const ROYAL_DEEP = "#3D1A5C";

function useReducedMotion(): boolean {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/** A bar that grows from the floor to its height, once. */
function GrowingBar({
  position,
  size,
  height,
  color,
  delay,
  still,
  onHover,
  active,
}: {
  position: [number, number, number];
  size: [number, number];
  height: number;
  color: string;
  delay: number;
  still: boolean;
  onHover: (on: boolean) => void;
  active: boolean;
}) {
  const ref = useRef<THREE.Group>(null);
  const t0 = useRef<number | null>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    if (still) {
      ref.current.scale.y = 1;
      return;
    }
    if (t0.current === null) t0.current = clock.elapsedTime;
    const p = Math.min(1, Math.max(0, (clock.elapsedTime - t0.current - delay) / 0.9));
    const eased = 1 - Math.pow(1 - p, 3);
    ref.current.scale.y = Math.max(0.001, eased);
  });
  return (
    <group ref={ref} position={[position[0], 0, position[2]]}>
      <RoundedBox
        args={[size[0], height, size[1]]}
        radius={Math.min(0.04, height / 2.2, size[0] / 3)}
        smoothness={3}
        position={[0, height / 2, 0]}
        onPointerOver={(e) => {
          e.stopPropagation();
          onHover(true);
        }}
        onPointerOut={() => onHover(false)}
      >
        <meshStandardMaterial color={color} roughness={0.45} metalness={0.1} emissive={color} emissiveIntensity={active ? 0.6 : 0.22} />
      </RoundedBox>
    </group>
  );
}

/** Pull the camera back on narrow screens so the whole chart (fitWidth wide) stays in view. */
function FitCamera({ base, fitWidth }: { base: [number, number, number]; fitWidth: number }) {
  const { camera, size } = useThree();
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const aspect = size.width / Math.max(1, size.height);
    const hfov = 2 * Math.atan(Math.tan(((cam.fov ?? 36) * Math.PI) / 360) * aspect);
    const need = (fitWidth / 2) / Math.tan(hfov / 2) * 1.08;
    const len = Math.hypot(...base);
    const k = Math.max(1, need / len);
    cam.position.set(base[0] * k, base[1] * k, base[2] * k);
    cam.updateProjectionMatrix();
  }, [camera, size, base, fitWidth]);
  return null;
}

function Stage({ children, camera, autoRotate, fitWidth }: { children: React.ReactNode; camera: [number, number, number]; autoRotate: boolean; fitWidth: number }) {
  return (
    <Canvas camera={{ position: camera, fov: 36 }} dpr={sceneDpr()} gl={{ antialias: true, alpha: true }} style={{ background: "transparent", touchAction: "pan-y" }}>
      <ambientLight intensity={0.55} />
      <directionalLight position={[6, 10, 6]} intensity={1.05} />
      <directionalLight position={[-6, 4, -4]} intensity={0.35} color="#9D5BC4" />
      <FitCamera base={camera} fitWidth={fitWidth} />
      <Suspense fallback={null}>{children}</Suspense>
      <OrbitControls
        enablePan={false}
        enableZoom={false}
        autoRotate={autoRotate}
        autoRotateSpeed={0.45}
        minPolarAngle={0.55}
        maxPolarAngle={1.25}
        minAzimuthAngle={-0.9}
        maxAzimuthAngle={0.9}
      />
    </Canvas>
  );
}

function Tip({ children }: { children: React.ReactNode }) {
  return (
    <div className="pointer-events-none whitespace-nowrap rounded-lg border border-border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-lg">{children}</div>
  );
}

/** 30 days × components. Height = share of checks the part was up that day. */
export function UptimeLandscape3D({ history }: { history: HistorySummary }) {
  const still = useReducedMotion();
  const [hover, setHover] = useState<string | null>(null);
  const cols = history.days.length;
  const rows = history.rows.length;
  const gap = 0.32;
  const w = 0.24;
  const x0 = -((cols - 1) * gap) / 2;
  const z0 = -((rows - 1) * 0.5) / 2;
  const cells = useMemo(
    () =>
      history.rows.flatMap((r, ri) =>
        r.cells.map((c, ci) => {
          // 90 % or less sits near the floor; 100 % is full height.
          const h = c.uptime == null ? 0.03 : 0.12 + (Math.max(0, c.uptime - 90) / 10) * 1.1;
          return { id: `${r.key}:${c.date}`, r, c, ri, ci, h, color: c.uptime == null ? NO_DATA : uptimeColor(c.uptime, c.worst) };
        })
      ),
    [history]
  );
  const hovered = cells.find((x) => x.id === hover);
  return (
    <Stage camera={[0, 6.2, 9.6]} autoRotate={!still && !hover} fitWidth={Math.hypot(cols * gap, rows * 0.5) + 0.8}>
      <group position={[0, -0.7, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.005, 0]}>
          <planeGeometry args={[cols * gap + 0.8, rows * 0.5 + 0.8]} />
          <meshStandardMaterial color={ROYAL_DEEP} transparent opacity={0.08} />
        </mesh>
        {cells.map((x) => (
          <GrowingBar
            key={x.id}
            position={[x0 + x.ci * gap, 0, z0 + x.ri * 0.5]}
            size={[w, 0.36]}
            height={x.h}
            color={x.color}
            delay={x.ci * 0.025 + x.ri * 0.05}
            still={still}
            active={hover === x.id}
            onHover={(on) => setHover((cur) => (on ? x.id : cur === x.id ? null : cur))}
          />
        ))}
        {hovered && (
          <Html position={[x0 + hovered.ci * gap, hovered.h + 0.25, z0 + hovered.ri * 0.5]} center zIndexRange={[20, 0]}>
            <Tip>
              <strong>{hovered.r.name}</strong> · {fmtDay(hovered.c.date)}
              <br />
              {hovered.c.uptime == null ? "No check recorded" : `${hovered.c.uptime}% up · ${hovered.c.checks} check${hovered.c.checks === 1 ? "" : "s"}`}
            </Tip>
          </Html>
        )}
        <ContactShadows position={[0, -0.01, 0]} opacity={0.3} scale={14} blur={2.4} color={ROYAL_DEEP} />
      </group>
    </Stage>
  );
}

/** Last 24 hours of database response time, one bar per hour. */
export function LatencySkyline3D({ history }: { history: HistorySummary }) {
  const still = useReducedMotion();
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(50, ...history.hours.map((h) => h.maxMs ?? 0));
  const gap = 0.36;
  const x0 = -((history.hours.length - 1) * gap) / 2;
  const h = hover == null ? null : history.hours[hover];
  return (
    <Stage camera={[0, 2.4, 6.6]} autoRotate={false} fitWidth={history.hours.length * gap + 0.6}>
      <group position={[0, -1.0, 0]}>
        {history.hours.map((hr, i) => {
          const height = hr.avgMs == null ? 0.03 : 0.1 + (hr.avgMs / max) * 2.1;
          return (
            <GrowingBar
              key={hr.hour}
              position={[x0 + i * gap, 0, 0]}
              size={[0.26, 0.26]}
              height={height}
              color={hr.avgMs == null ? NO_DATA : latencyColor(hr.avgMs)}
              delay={i * 0.03}
              still={still}
              active={hover === i}
              onHover={(on) => setHover((cur) => (on ? i : cur === i ? null : cur))}
            />
          );
        })}
        {h && hover != null && (
          <Html position={[x0 + hover * gap, (h.avgMs == null ? 0.03 : 0.1 + (h.avgMs / max) * 2.1) + 0.3, 0]} center zIndexRange={[20, 0]}>
            <Tip>
              <strong>{h.hour} UTC</strong>
              <br />
              {h.avgMs == null ? "No check recorded" : `Average ${h.avgMs} ms · slowest ${h.maxMs} ms · ${h.checks} check${h.checks === 1 ? "" : "s"}`}
            </Tip>
          </Html>
        )}
        <ContactShadows position={[0, -0.01, 0]} opacity={0.3} scale={12} blur={2.4} color={ROYAL_DEEP} />
      </group>
    </Stage>
  );
}
