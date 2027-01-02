import { createContext, useContext, useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { Motion } from "../mechanisms.ts";

export const MotionContext = createContext<Motion>({
  events: [],
  running: false,
  demo: null,
  separated: false,
  activity: null,
  permission: null,
});

export function useMotion() {
  return useContext(MotionContext);
}

// Offsets are relative to the assembled position. Keeping the children mounted
// preserves the animation phase and the live paper/terminal textures.
export function Layer({
  height,
  front = 0,
  children,
}: {
  height: number;
  front?: number;
  children: ReactNode;
}) {
  const group = useRef<THREE.Group>(null);
  const { separated } = useMotion();
  useFrame((_, dt) => {
    if (!group.current) return;
    const p = group.current.position;
    p.y = THREE.MathUtils.damp(p.y, separated ? height : 0, 6, dt);
    p.z = THREE.MathUtils.damp(p.z, separated ? front : 0, 6, dt);
  });
  return <group ref={group}>{children}</group>;
}
