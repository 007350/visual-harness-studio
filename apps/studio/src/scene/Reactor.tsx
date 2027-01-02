import { Billboard } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { MAT, canvasTexture } from "./materials.ts";
import { TickRing, turnedGeometry } from "./parts.tsx";

const SPHERE_R = 0.83;
const INNER_R = 0.92;
const OUTER_R = 1.045;

// The chamfered profile gives the rings broad faces and narrow polished edges.
function gimbalGeometry(radius: number, width: number) {
  const inner = radius - width / 2;
  const outer = radius + width / 2;
  return turnedGeometry([
    [inner, -0.04],
    [inner + 0.008, -0.05],
    [outer - 0.008, -0.05],
    [outer, -0.04],
    [outer, 0.04],
    [outer - 0.008, 0.05],
    [inner + 0.008, 0.05],
    [inner, 0.04],
    [inner, -0.04],
  ], 144);
}

const INNER_RING = gimbalGeometry(INNER_R, 0.063);
const OUTER_RING = gimbalGeometry(OUTER_R, 0.087);
const BEARING_COLLAR = new THREE.CylinderGeometry(0.107, 0.12, 0.06, 32);
const BEARING_CAP = new THREE.CylinderGeometry(0.074, 0.081, 0.032, 32);
const BEARING_SCREW = new THREE.CylinderGeometry(0.036, 0.036, 0.013, 6);

export function Reactor({ active, step }: { active: boolean; step: number }) {
  const gimbal = useRef<THREE.Group>(null);
  const innerRing = useRef<THREE.Group>(null);
  const pulse = useRef<THREE.Mesh>(null);
  const glow = useRef<THREE.MeshBasicMaterial>(null);
  const previous = useRef(step);
  const age = useRef(1);
  const emblem = useMemo(
    () => canvasTexture("reactor-mark", 512, 256, (ctx, w, h) => {
      ctx.translate(w / 2, h / 2);
      ctx.strokeStyle = "white";
      ctx.lineWidth = 24;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      for (let i = 0; i < 256; i++) {
        const a = (i * Math.PI) / 128;
        const x = 160 * Math.sin(a);
        const y = 74 * Math.sin(2 * a);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();
    }),
    [],
  );

  useFrame(({ clock }, delta) => {
    if (previous.current !== step) {
      previous.current = step;
      age.current = step ? 0 : 1;
    }
    const dt = Math.min(delta, 0.075);
    age.current = Math.min(1, age.current + dt * 1.4);
    if (gimbal.current) {
      const yaw = (active ? 0.22 : 0.12) * Math.sin(clock.elapsedTime * 0.8);
      gimbal.current.rotation.y = THREE.MathUtils.damp(gimbal.current.rotation.y, yaw, 4, dt);
    }
    if (innerRing.current) {
      innerRing.current.rotation.x = THREE.MathUtils.damp(
        innerRing.current.rotation.x,
        -1.30 + (active ? 0.22 : 0.1) * Math.sin(clock.elapsedTime * 1.45),
        4,
        dt,
      );
    }
    if (glow.current) {
      const power = 0.65 + 0.08 * Math.sin(clock.elapsedTime * 1.8) + (active ? 0.7 : 0) + (1 - age.current);
      glow.current.color.setRGB(0.018, 0.59, 2.6).multiplyScalar(power);
    }
    if (pulse.current) {
      pulse.current.scale.setScalar(0.54 + age.current * 1.15);
      (pulse.current.material as THREE.MeshBasicMaterial).opacity = 1 - age.current;
    }
  });

  return (
    <>
      <mesh ref={pulse} position={[0, -0.21, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.965, 1, 128]} />
        <meshBasicMaterial color="#42cfff" transparent opacity={0} depthWrite={false} />
      </mesh>
      <TickRing radius={0.54} y={-0.35} count={48} length={0.09} width={0.014} material={MAT.silver} longEvery={4} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.344, 0]}>
        <torusGeometry args={[0.435, 0.018, 10, 96]} />
        <meshBasicMaterial color={[0.02, 0.53, 2.7]} />
      </mesh>
      <group position={[0, 0.59, 0]}>
        <mesh castShadow>
          <sphereGeometry args={[SPHERE_R, 64, 48]} />
          <meshPhysicalMaterial
            color="#b9d4ff"
            transmission={1}
            thickness={0.63}
            attenuationColor="#237ffd"
            attenuationDistance={0.58}
            ior={1.45}
            roughness={0.082}
            clearcoat={0.75}
            clearcoatRoughness={0.07}
          />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.57, 48, 32]} />
          <meshPhysicalMaterial
            color="#05265c"
            emissive="#075cbf"
            emissiveIntensity={0.46}
            metalness={0.38}
            roughness={0.24}
            clearcoat={0.65}
          />
        </mesh>
        <mesh position={[0, -0.29, 0]} rotation={[Math.PI / 2 - 0.26, 0.08, 0.06]}>
          <torusGeometry args={[0.6, 0.022, 12, 80]} />
          <meshBasicMaterial ref={glow} color={[0.018, 0.59, 2.6]} />
        </mesh>
        <mesh rotation={[0.65, -0.4, 0]}>
          <torusGeometry args={[0.641, 0.013, 8, 80]} />
          <meshBasicMaterial color={[0.022, 0.18, 0.85]} />
        </mesh>
        <Billboard>
          <mesh position={[0, 0, SPHERE_R + 0.008]}>
            <planeGeometry args={[0.87, 0.435]} />
            <meshBasicMaterial map={emblem} color={[1.35, 1.55, 1.9]} transparent depthWrite={false} />
          </mesh>
        </Billboard>
        <group ref={gimbal} rotation={[0, 0, -0.18]}>
          <group rotation={[0.38, 0, 0]}>
            <mesh geometry={OUTER_RING} material={MAT.silver} castShadow receiveShadow />
            <TickRing radius={OUTER_R - 0.025} y={0.051} count={72} length={0.032} width={0.01} material={MAT.gunmetal} longEvery={6} />
          </group>
          <group ref={innerRing} rotation={[-1.30, 0, 0]}>
            <mesh geometry={INNER_RING} material={MAT.chrome} castShadow receiveShadow />
          </group>
          {[-1, 1].map((side) => (
            <group key={side} position={[side * 1.004, 0, 0]} rotation={[0, 0, -side * Math.PI / 2]}>
              <mesh material={MAT.gunmetal}>
                <cylinderGeometry args={[0.07, 0.07, 0.155, 28]} />
              </mesh>
              <mesh geometry={BEARING_COLLAR} position={[0, 0.072, 0]} material={MAT.brass} castShadow />
              <mesh geometry={BEARING_CAP} position={[0, 0.111, 0]} material={MAT.chrome} />
              <mesh geometry={BEARING_SCREW} position={[0, 0.134, 0]} material={MAT.brass} />
            </group>
          ))}
        </group>
      </group>
    </>
  );
}
