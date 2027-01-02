import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { displayLog, eventText } from "../mechanisms.ts";
import { MAT, type Vec3 } from "./materials.ts";
import { BoltSet, Cable, plateGeometry } from "./parts.tsx";
import { useMotion } from "./Motion.tsx";

// One mutable texture per instrument. Task text and session data never enter
// the global texture cache. Only re-upload pixels when the event log changes.
export function useReadout(paper: boolean) {
  const { events, demo } = useMotion();
  const stage = demo?.stage ?? null;
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = paper ? 640 : 384;
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    return map;
  }, [paper]);
  useEffect(() => () => texture.dispose(), [texture]);
  useLayoutEffect(() => {
    const rows = displayLog(events, stage);
    const ctx = texture.image.getContext("2d")!;
    const h = texture.image.height;
    ctx.fillStyle = paper ? "#fffcf6" : "#07152a";
    ctx.fillRect(0, 0, 640, h);
    ctx.textBaseline = "middle";
    ctx.font = "bold 34px monospace";
    ctx.fillStyle = paper ? "#e55788" : "#5be5ff";
    ctx.fillRect(0, 0, 640, 6);
    ctx.fillText(
      (stage !== null ? "DEMO / " : "") +
        (paper ? "SESSION" : "HOST") +
        "   " +
        String(rows.length).padStart(2, "0"),
      38,
      44,
    );
    if (paper) {
      for (let y = 20; y < h; y += 32) {
        for (const x of [14, 626]) {
          ctx.fillStyle = "#c4ced9";
          ctx.beginPath();
          ctx.arc(x, y, 6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.fillStyle = "#24344b";
      for (let x = 40; x < 605; x += 10)
        ctx.fillRect(x, 542, x % 30 === 0 ? 8 : 3, 48);
    }
    if (!rows.length) {
      ctx.fillStyle = paper ? "#526783" : "#8cfdca";
      ctx.font = "bold 40px monospace";
      ctx.fillText(paper ? "LOG  /  READY" : "> READY", 42, 132);
      if (!paper) ctx.fillText("  mock-model", 42, 198);
      else
        for (let i = 0; i < 5; i++)
          ctx.fillRect(42, 206 + 54 * i, 460 - i * 52, 6);
    }
    rows.slice(-6).forEach((event, i) => {
      const y = paper ? 116 + i * 68 : 95 + i * 45;
      const error = event.type === "tool_result" && !event.ok;
      ctx.fillStyle = error
        ? "#ec5555"
        : paper
          ? "#1a2738"
          : event.type === "tool_call"
            ? "#ffca74"
            : "#89ffd1";
      ctx.font = "bold 38px monospace";
      ctx.fillText(
        String(Math.max(0, rows.length - 6) + i + 1).padStart(2, "0") +
          "  " +
          eventText(event),
        40,
        y,
        560,
      );
    });
    texture.needsUpdate = true;
  }, [events, stage, texture, paper]);
  return texture;
}

export function Printer() {
  const { events, demo } = useMotion();
  const n = demo ? demo.stage + 1 : events.length;
  const paper = useReadout(true);
  const feed = useRef(0.42);
  const strip = useMemo(() => new THREE.PlaneGeometry(0.746, 1, 1, 36), []);
  const built = useRef(false);
  const roll = useRef<THREE.Group>(null);
  const head = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => {
    if (!roll.current || !head.current) return;
    const target = 0.42 + Math.min(6, n) * 0.078;
    const len = THREE.MathUtils.damp(feed.current, target, 7, dt);
    if (!built.current || Math.abs(len - feed.current) > 0.00001) {
      built.current = true;
      feed.current = len;
      // Bend the ribbon along its arc length, with the first edge held in the slot.
      const pos = strip.attributes.position;
      let y = 0,
        z = 0;
      for (let i = 0; i <= 36; i++) {
        const angle = -0.31 + 0.82 * (i / 36) ** 2;
        if (i) {
          y += (Math.sin(angle) * len) / 36;
          z += (Math.cos(angle) * len) / 36;
        }
        pos.setXYZ(i * 2, -0.373, y, z);
        pos.setXYZ(i * 2 + 1, 0.373, y, z);
      }
      pos.needsUpdate = true;
      strip.computeBoundingSphere();
    }
    // Paper leaves the pinch roller without slipping.
    roll.current.rotation.x = len / 0.14;
    head.current.position.x = THREE.MathUtils.damp(
      head.current.position.x,
      n % 2 ? 0.32 : -0.32,
      6,
      dt,
    );
  });
  return (
    <>
      <group position={[0, 0.213, -0.24]} ref={roll}>
        <mesh material={MAT.ceramic} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.14, 0.14, 0.76, 48]} />
        </mesh>
        <mesh position={[0, 0.137, 0]} material={MAT.silver}>
          <boxGeometry args={[0.76, 0.005, 0.014]} />
        </mesh>
        <mesh material={MAT.brass} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.037, 0.037, 1.02, 24]} />
        </mesh>
      </group>
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh position={[side * 0.429, 0.14, -0.24]} material={MAT.gunmetal}>
            <boxGeometry args={[0.05, 0.25, 0.17]} />
          </mesh>
          <mesh
            position={[side * 0.43, 0.214, -0.24]}
            material={MAT.brushed}
            rotation={[0, 0, Math.PI / 2]}
          >
            <cylinderGeometry args={[0.087, 0.087, 0.055, 32]} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.052, 0.025]} material={MAT.blackMetal}>
        <boxGeometry args={[0.86, 0.064, 0.12]} />
      </mesh>
      <mesh ref={head} position={[-0.32, 0.092, 0.025]}>
        <boxGeometry args={[0.148, 0.023, 0.055]} />
        <meshBasicMaterial color="#ff3875" />
      </mesh>
      <mesh geometry={strip} position={[0, 0.014, 0.078]} castShadow>
        <meshBasicMaterial map={paper} side={THREE.DoubleSide} />
      </mesh>
    </>
  );
}

const tileIndices = Array.from({ length: 16 }, (_, i) => i);
export function ComputeDie() {
  const { demo, events, running } = useMotion();
  const last = events.at(-1);
  const stage =
    demo?.stage ?? (!running ? -1 : last?.type === "tool_call" ? 2 : 1);
  const grid = useRef<THREE.Group>(null);
  useFrame(({ clock }, dt) => {
    grid.current?.children.forEach((node, i) => {
      const material = (
        node as THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>
      ).material;
      const row = Math.floor(i / 4);
      const scanning =
        stage === 1 && row === Math.floor(clock.elapsedTime * 5) % 4;
      const power =
        stage === -1
          ? 0.16
          : scanning
            ? 3
            : stage === 2
              ? 1.65
              : row <= stage
                ? 0.95
                : 0.09;
      material.emissiveIntensity = THREE.MathUtils.damp(
        material.emissiveIntensity,
        power,
        14,
        dt,
      );
    });
  });
  return (
    <group position={[0, -0.208, 0]}>
      <mesh material={MAT.blackMetal}>
        <boxGeometry args={[0.67, 0.065, 0.67]} />
      </mesh>
      <group ref={grid}>
        {tileIndices.map((i) => (
          <mesh
            key={i}
            position={[
              ((i % 4) - 1.5) * 0.132,
              0.052,
              (Math.floor(i / 4) - 1.5) * 0.132,
            ]}
          >
            <boxGeometry args={[0.116, 0.038, 0.116]} />
            <meshStandardMaterial
              color="#312477"
              metalness={0.55}
              roughness={0.24}
              emissive={i % 3 ? "#7540ff" : "#459dff"}
              emissiveIntensity={0.2}
            />
          </mesh>
        ))}
      </group>
      {[0, 1, 2, 3].map((i) => (
        <group key={i} rotation={[0, (i * Math.PI) / 2, 0]}>
          <mesh material={MAT.gold} position={[0, 0.041, 0.305]}>
            <boxGeometry args={[0.598, 0.017, 0.012]} />
          </mesh>
          {[-2, -1, 0, 1, 2].map((j) => (
            <mesh
              key={j}
              material={MAT.brushed}
              position={[j * 0.105, -0.045, 0.423]}
              castShadow
            >
              <boxGeometry args={[0.046, 0.131, 0.132]} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

const link = 0.368;
const LINK_CASTING = plateGeometry(link, 0.116, 0.07, 0.027, 0.011);
const LINK_CABLE: Vec3[] = [
  [0.03, 0.012, 0.07],
  [0.065, 0.052, 0.09],
  [0.19, 0.062, 0.086],
  [0.274, 0.035, 0.078],
  [0.322, 0.01, 0.064],
];
const ARM_BASE_BOLTS = [
  { p: [-0.108, 0.015, 0.105] as Vec3, s: 0.55 },
  { p: [0.108, 0.015, 0.105] as Vec3, s: 0.55 },
  { p: [-0.108, 0.015, -0.105] as Vec3, s: 0.55 },
  { p: [0.108, 0.015, -0.105] as Vec3, s: 0.55 },
];
const TOOL_FIXTURE = plateGeometry(0.284, 0.23, 0.028, 0.024, 0.006);
const TOOL_WORKPIECE = plateGeometry(0.192, 0.147, 0.024, 0.015, 0.005);

function Link() {
  return (
    <>
      <mesh
        geometry={LINK_CASTING}
        material={MAT.ceramic}
        position={[link / 2, 0, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        castShadow
        receiveShadow
      />
      <Cable points={LINK_CABLE} radius={0.013} segments={18} />
      <mesh material={MAT.gunmetal} position={[link / 2, 0.038, 0]}>
        <boxGeometry args={[0.235, 0.005, 0.04]} />
      </mesh>
      <mesh material={MAT.brass} castShadow>
        <cylinderGeometry args={[0.079, 0.079, 0.096, 32]} />
      </mesh>
      <mesh position={[0, 0.052, 0]} material={MAT.gunmetal}>
        <cylinderGeometry args={[0.044, 0.044, 0.014, 24]} />
      </mesh>
    </>
  );
}

export function ToolArm() {
  const { demo, events, running } = useMotion();
  const last = events.at(-1);
  const stage = demo?.stage ?? (running && last?.type === "tool_call" ? 1 : 2);
  const write =
    demo || (last?.type === "tool_call" && last.name === "write_file");
  const shoulder = useRef<THREE.Group>(null);
  const elbow = useRef<THREE.Group>(null);
  const tip = useRef<THREE.Group>(null);
  const progress = useRef(0);
  useFrame((_, dt) => {
    if (!shoulder.current || !elbow.current || !tip.current) return;
    const t = (progress.current = THREE.MathUtils.damp(
      progress.current,
      stage === 1 ? 1 : stage === 0 ? 0.42 : 0,
      5,
      dt,
    ));
    // Solve the two-link arm in the horizontal plane, then lower the spindle.
    const dx = -0.24 - 0.26 * Math.min(1, t * 1.5),
      dz = -0.37 + 0.29 * Math.min(1, t * 1.5);
    const bend = Math.acos(
      THREE.MathUtils.clamp((dx * dx + dz * dz) / (2 * link * link) - 1, -1, 1),
    );
    shoulder.current.rotation.y = Math.atan2(-dz, dx) + bend / 2;
    elbow.current.rotation.y = -bend;
    tip.current.position.y =
      -THREE.MathUtils.smoothstep(t, 0.65, 1) * (write ? 0.211 : 0.135);
    tip.current.rotation.y += dt * t * 13;
  });
  return (
    <>
      <group position={[0.02, -0.318, 0.22]}>
        <mesh geometry={TOOL_FIXTURE} rotation={[-Math.PI / 2, 0, 0]} material={MAT.brushed} castShadow />
        <mesh geometry={TOOL_WORKPIECE} position={[0, 0.021, 0]} rotation={[-Math.PI / 2, 0, 0]} material={MAT.pcb} castShadow />
        <mesh position={[0, 0.039, 0]}>
          <boxGeometry args={[0.079, 0.009, 0.073]} />
          <meshBasicMaterial color={stage === 1 ? "#3ce8b2" : "#245a53"} />
        </mesh>
        {[-0.057, 0.057].map((x) => (
          <mesh key={x} position={[x, 0.039, 0]} material={MAT.gold}>
            <boxGeometry args={[0.013, 0.008, 0.11]} />
          </mesh>
        ))}
      </group>
      <group position={[0.52, -0.36, 0.3]}>
        <mesh material={MAT.brushed} position={[0, 0.013, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.147, 0.162, 0.057, 36]} />
        </mesh>
        <BoltSet items={ARM_BASE_BOLTS} material={MAT.brass} />
        <mesh material={MAT.gunmetal} position={[0, 0.18, 0]} castShadow>
          <cylinderGeometry args={[0.092, 0.14, 0.42, 32]} />
        </mesh>
        <mesh position={[0, 0.32, 0]}>
          <cylinderGeometry args={[0.108, 0.11, 0.048, 32]} />
          <meshBasicMaterial color="#19dfa0" />
        </mesh>
        <group ref={shoulder} position={[0, 0.42, 0]}>
          <Link />
          <group ref={elbow} position={[link, 0.094, 0]}>
            <Link />
            <group position={[link, 0, 0]}>
              <mesh material={MAT.gunmetal}>
                <cylinderGeometry args={[0.074, 0.074, 0.18, 24]} />
              </mesh>
              <mesh material={MAT.brass} position={[0, -0.072, 0]} castShadow>
                <cylinderGeometry args={[0.077, 0.07, 0.033, 24]} />
              </mesh>
              <group ref={tip}>
                <mesh position={[0, -0.019, 0]} material={MAT.chrome}>
                  <cylinderGeometry args={[0.032, 0.032, 0.31, 16]} />
                </mesh>
                <mesh position={[0, -0.19, 0]} material={MAT.brass}>
                  <cylinderGeometry args={[0.046, 0.014, 0.043, 8]} />
                </mesh>
              </group>
            </group>
          </group>
        </group>
      </group>
    </>
  );
}
