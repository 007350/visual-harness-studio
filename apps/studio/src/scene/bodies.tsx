import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { createLoopGeometry, createWrenchGeometry } from "../icons.tsx";
import type { ModuleId } from "../modules.ts";
import {
  MAT,
  accentMaterials,
  canvasTexture,
  chipBoardTexture,
  decalTexture,
  glassMaterial,
  glowTexture,
  nameplateTexture,
  terminalTexture,
  type Euler3,
  type Vec3,
} from "./materials.ts";
import {
  BoltSet,
  Cable,
  FACE_ROT,
  Instanced,
  Led,
  RingBolts,
  SmdRow,
  TickRing,
  framePlateGeometry,
  gearGeometry,
  grilleGeometry,
  hexPrismGeometry,
  plateGeometry,
  turnedGeometry,
  type InstanceItem,
} from "./parts.tsx";

/* ------------------------------------------------------------------ */
/* 公共                                                                */
/* ------------------------------------------------------------------ */

function NameTag({
  code,
  title,
  accent,
  w = 0.52,
  position,
  rotation = [-Math.PI / 2, 0, 0],
}: {
  code: string;
  title: string;
  accent: string;
  w?: number;
  position: Vec3;
  rotation?: Euler3;
}) {
  const texture = nameplateTexture(code, title, accent);
  const h = w / 4;
  const plate = useMemo(() => plateGeometry(w + 0.05, h + 0.032, 0.016, 0.014, 0.005), [w, h]);
  return (
    <group position={position} rotation={rotation}>
      <mesh geometry={plate} material={MAT.brushed} />
      {texture ? (
        <mesh position={[0, 0, 0.011]}>
          <planeGeometry args={[w, h]} />
          <meshBasicMaterial map={texture} />
        </mesh>
      ) : null}
    </group>
  );
}

function Decal({
  texture,
  w,
  h,
  position,
  rotation = [-Math.PI / 2, 0, 0],
  opacity = 1,
}: {
  texture: THREE.Texture | null;
  w: number;
  h: number;
  position: Vec3;
  rotation?: Euler3;
  opacity?: number;
}) {
  if (!texture) return null;
  return (
    <mesh position={position} rotation={rotation}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial map={texture} transparent opacity={opacity} depthWrite={false} />
    </mesh>
  );
}

/* ------------------------------------------------------------------ */
/* Loop：悬浮蓝宝石核心 + 精密回转台                                     */
/* ------------------------------------------------------------------ */

const LOOP_PLINTH = turnedGeometry(
  [
    [0, 0],
    [1.18, 0],
    [1.18, 0.036],
    [1.142, 0.07],
    [0, 0.07],
  ],
  80,
);
const LOOP_DECK = turnedGeometry(
  [
    [0, 0],
    [0.9, 0],
    [0.9, 0.026],
    [0.874, 0.055],
    [0, 0.055],
  ],
  72,
);
const LOOP_POD = plateGeometry(0.19, 0.16, 0.075, 0.03, 0.008);
const LOOP_DECOR_RING = new THREE.TorusGeometry(0.885, 0.012, 8, 96);
const GEM_GEOMETRY = new THREE.LatheGeometry(
  [
    [0, -0.46],
    [0.22, -0.3],
    [0.44, -0.06],
    [0.46, 0.08],
    [0.3, 0.3],
    [0.14, 0.42],
    [0, 0.46],
  ].map(([r, y]) => new THREE.Vector2(r, y)),
  8,
);
const LOOP_SPARKS = Array.from({ length: 5 }, (_, i) => i);

function LoopBody({ active }: { active: boolean }) {
  const accent = "#2f7fe0";
  const acc = useMemo(() => accentMaterials(accent), []);
  const core = useRef<THREE.Group>(null);
  const helix = useRef<THREE.Mesh>(null);
  const ringA = useRef<THREE.Group>(null);
  const ringB = useRef<THREE.Group>(null);
  const halo = useRef<THREE.Mesh>(null);
  const light = useRef<THREE.PointLight>(null);
  const helixGeometry = useMemo(() => createLoopGeometry(), []);
  const gemMaterial = useMemo(() => glassMaterial("#5aa6f5", 0.5, { flatShading: true }), []);
  const haloMaterial = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: glowTexture(accent),
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  );
  const helixMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(accent).lerp(new THREE.Color("#ffffff"), 0.3),
        emissive: new THREE.Color(accent),
        emissiveIntensity: 2.4,
        roughness: 0.3,
        metalness: 0.1,
      }),
    [],
  );

  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime;
    const wave = 0.5 + Math.sin(t * 1.4) * 0.5;
    const boost = active ? 0.4 : 0;
    if (core.current) {
      core.current.position.y = 0.36 + Math.sin(t * 0.85) * 0.04;
      core.current.rotation.y = t * 0.16;
    }
    if (helix.current) {
      helix.current.rotation.y = -t * 0.55;
      helix.current.position.y = Math.sin(t * 1.3) * 0.02;
    }
    if (ringA.current) ringA.current.rotation.y = t * 0.46;
    if (ringB.current) ringB.current.rotation.y = -t * 0.3;
    if (halo.current) {
      const material = halo.current.material as THREE.MeshBasicMaterial;
      material.opacity = THREE.MathUtils.damp(material.opacity, 0.14 + wave * 0.08 + boost * 0.12, 4, delta);
    }
    if (helixMaterial) helixMaterial.emissiveIntensity = 1.9 + wave * 0.9 + boost * 0.8;
    if (light.current) light.current.intensity = 0.35 + wave * 0.3 + boost * 0.4;
  });

  const podAngles = [Math.PI / 4, (Math.PI * 3) / 4, (Math.PI * 5) / 4, (Math.PI * 7) / 4];

  return (
    <group>
      {/* 下座：石墨色回转底座 */}
      <mesh geometry={LOOP_PLINTH} position={[0, -0.5, 0]} material={MAT.gunmetal} castShadow receiveShadow />
      {/* 底座顶面刻度环 */}
      <TickRing radius={1.0} y={-0.427} count={72} length={0.07} width={0.012} material={MAT.chrome} longEvery={6} />
      <mesh geometry={LOOP_DECOR_RING} position={[0, -0.427, 0]} rotation={[Math.PI / 2, 0, 0]} material={acc.anodized} />
      {/* 银色台面 */}
      <mesh geometry={LOOP_DECK} position={[0, -0.43, 0]} material={MAT.brushed} castShadow receiveShadow />
      {/* 台面中央的暗色凹盘 + 呼吸光池 */}
      <mesh position={[0, -0.368, 0]} material={MAT.gunmetal}>
        <cylinderGeometry args={[0.64, 0.64, 0.014, 64]} />
      </mesh>
      <mesh ref={halo} position={[0, -0.359, 0]} rotation={[-Math.PI / 2, 0, 0]} material={haloMaterial}>
        <circleGeometry args={[0.64, 48]} />
      </mesh>
      <RingBolts radius={0.815} y={-0.375} count={4} phase={0} scale={0.68} />
      {/* 四个悬浮发射极 */}
      {podAngles.map((angle) => (
        <group
          key={angle}
          position={[Math.cos(angle) * 0.775, -0.375, Math.sin(angle) * 0.775]}
          rotation={[0, Math.PI / 2 - angle, 0]}
        >
          <mesh geometry={LOOP_POD} position={[0, 0.046, 0]} rotation={[-Math.PI / 2, 0, 0]} material={MAT.gunmetal} castShadow />
          <mesh position={[0, 0.1, 0]} rotation={[Math.PI / 2, 0, 0]} material={MAT.copper}>
            <torusGeometry args={[0.052, 0.012, 10, 28]} />
          </mesh>
          <mesh position={[0, 0.122, 0]} rotation={[Math.PI / 2, 0, 0]} material={MAT.copper}>
            <torusGeometry args={[0.036, 0.01, 10, 24]} />
          </mesh>
          <mesh position={[0, 0.14, 0]} material={MAT.blackMetal}>
            <cylinderGeometry args={[0.02, 0.024, 0.05, 20]} />
          </mesh>
          <mesh position={[0, 0.115, -0.056]} material={acc.lamp}>
            <cylinderGeometry args={[0.011, 0.011, 0.085, 12]} />
          </mesh>
        </group>
      ))}

      {/* 蓝宝石核心 */}
      <group ref={core} position={[0, 0.36, 0]}>
        <mesh geometry={GEM_GEOMETRY} material={gemMaterial} renderOrder={4} />
        <mesh ref={helix} geometry={helixGeometry} material={helixMaterial} scale={1.08} />
        {LOOP_SPARKS.map((i) => {
          const a = (i / LOOP_SPARKS.length) * Math.PI * 2;
          return (
            <mesh
              key={i}
              position={[Math.cos(a) * 0.17, Math.sin(a * 1.7) * 0.14, Math.sin(a) * 0.17]}
              material={acc.lamp}
            >
              <sphereGeometry args={[0.016, 10, 10]} />
            </mesh>
          );
        })}
        <pointLight ref={light} position={[0, 0.02, 0]} color="#67a9ff" intensity={0.4} distance={1.6} />
      </group>

      {/* 双机械环 */}
      <group position={[0, 0.36, 0]} rotation={[0.4, 0, 0.3]}>
        <group ref={ringA}>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={MAT.chrome} castShadow>
            <torusGeometry args={[0.72, 0.022, 12, 96]} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={acc.anodized}>
            <torusGeometry args={[0.72, 0.03, 10, 18, 0.6]} />
          </mesh>
          <mesh position={[0.72, 0, 0]} material={MAT.gunmetal}>
            <boxGeometry args={[0.07, 0.06, 0.11]} />
          </mesh>
          <mesh position={[0.72, 0.045, 0]} material={MAT.brass}>
            <boxGeometry args={[0.032, 0.02, 0.05]} />
          </mesh>
        </group>
      </group>
      <group position={[0, 0.36, 0]} rotation={[-0.52, 0, -0.36]}>
        <group ref={ringB}>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={MAT.silver} castShadow>
            <torusGeometry args={[0.78, 0.014, 10, 96]} />
          </mesh>
          <mesh position={[-0.78, 0, 0]} material={MAT.brass}>
            <cylinderGeometry args={[0.05, 0.05, 0.035, 20]} />
          </mesh>
        </group>
      </group>

      <NameTag code="L-00" title="Loop" accent={accent} w={0.5} position={[0, -0.419, 0.995]} />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Model：带针脚的精密处理器                                            */
/* ------------------------------------------------------------------ */

const MODEL_BASE = plateGeometry(1.66, 1.66, 0.05, 0.08, 0.012);
const MODEL_SOCKET = framePlateGeometry(1.12, 1.12, 0.085, 0.06, 0.04, 0.012);
const MODEL_SUBSTRATE = plateGeometry(0.95, 0.95, 0.018, 0.03, 0.006);
const MODEL_IHS = plateGeometry(0.6, 0.6, 0.085, 0.05, 0.018);
const MODEL_LIP = plateGeometry(0.5, 0.5, 0.014, 0.04, 0.008);
const MODEL_PIN = new THREE.CylinderGeometry(0.017, 0.019, 0.085, 12).translate(0, 0.0425, 0);
const MODEL_B = -0.426; // 基板上表面

const MODEL_PINS: InstanceItem[] = (() => {
  const items: InstanceItem[] = [];
  const cols = Array.from({ length: 11 }, (_, i) => -0.5 + i * 0.1);
  for (const z of [-0.655, -0.595, 0.595, 0.655]) {
    for (const x of cols) items.push({ p: [x, MODEL_B, z] });
  }
  for (const x of [-0.655, -0.595, 0.595, 0.655]) {
    for (const z of cols) {
      if (Math.abs(z) > 0.52) continue;
      items.push({ p: [x, MODEL_B, z] });
    }
  }
  return items;
})();

const MODEL_SOCKET_BOLTS: InstanceItem[] = [
  [-0.49, -0.49],
  [-0.49, 0],
  [-0.49, 0.49],
  [0, -0.49],
  [0, 0.49],
  [0.49, -0.49],
  [0.49, 0],
  [0.49, 0.49],
].map(([x, z]) => ({ p: [x as number, -0.342, z as number], s: 0.62 }));

function ModelBody({ accent }: { accent: string }) {
  const acc = useMemo(() => accentMaterials(accent), [accent]);
  const board = chipBoardTexture();
  const ihsText = decalTexture("model-ihs", ["MODEL", "HX-01 · 02"], "#39404c");
  const pinsMaterial = MAT.gold;

  return (
    <group>
      {/* 深色基板 */}
      <mesh geometry={MODEL_BASE} position={[0, -0.463, 0]} rotation={[-Math.PI / 2, 0, 0]} material={MAT.gunmetal} castShadow receiveShadow />
      {/* 镀金 PGA 针脚阵列 */}
      <Instanced geometry={MODEL_PIN} material={pinsMaterial} items={MODEL_PINS} />
      {/* 插座框 */}
      <mesh geometry={MODEL_SOCKET} position={[0, -0.384, 0]} material={MAT.shellCool} castShadow receiveShadow />
      <BoltSet items={MODEL_SOCKET_BOLTS} material={MAT.chrome} />
      {/* 基板内芯：深紫阻焊 + 金走线 */}
      <mesh geometry={MODEL_SUBSTRATE} position={[0, -0.41, 0]} rotation={[-Math.PI / 2, 0, 0]} material={MAT.blackMetal} />
      {board ? (
        <mesh position={[0, -0.392, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.9, 0.9]} />
          <meshBasicMaterial map={board} />
        </mesh>
      ) : null}
      {/* 贴片电容两排 */}
      <SmdRow count={5} spacing={0.088} position={[0, -0.377, 0.365]} />
      <SmdRow count={5} spacing={0.088} position={[0, -0.377, -0.365]} />
      <SmdRow count={5} spacing={0.088} position={[0.365, -0.377, 0]} rotation={[0, Math.PI / 2, 0]} />
      <SmdRow count={5} spacing={0.088} position={[-0.365, -0.377, 0]} rotation={[0, Math.PI / 2, 0]} />
      {/* 均热顶盖（IHS） */}
      <mesh geometry={MODEL_IHS} position={[0, -0.333, 0]} rotation={[-Math.PI / 2, 0, 0]} material={MAT.brushed} castShadow receiveShadow />
      <mesh geometry={MODEL_LIP} position={[0, -0.257, 0]} rotation={[-Math.PI / 2, 0, 0]} material={MAT.chrome} castShadow />
      <Decal texture={ihsText} w={0.42} h={0.131} position={[0, -0.2395, 0.01]} />
      {/* 角落定位点 */}
      {[
        [-0.25, 0.25],
        [0.25, 0.25],
        [-0.25, -0.25],
        [0.25, -0.25],
      ].map(([x, z]) => (
        <mesh key={`${x}-${z}`} position={[x, -0.24, z]} material={acc.anodized}>
          <cylinderGeometry args={[0.018, 0.018, 0.004, 14]} />
        </mesh>
      ))}
      {/* 压紧杆 */}
      <mesh position={[-0.01, -0.3, 0.507]} rotation={[0, 0, Math.PI / 2]} material={MAT.chrome} castShadow>
        <cylinderGeometry args={[0.02, 0.02, 1.02, 18]} />
      </mesh>
      <mesh position={[-0.46, -0.3, 0.507]} material={MAT.gunmetal}>
        <boxGeometry args={[0.085, 0.085, 0.095]} />
      </mesh>
      <mesh position={[0.3, -0.3, 0.507]} material={MAT.gunmetal}>
        <boxGeometry args={[0.07, 0.07, 0.09]} />
      </mesh>
      <mesh position={[0.5, -0.3, 0.507]} rotation={[0, 0, Math.PI / 2]} material={acc.anodized}>
        <cylinderGeometry args={[0.034, 0.034, 0.075, 20]} />
      </mesh>
      <NameTag code="M-02" title="Model" accent={accent} w={0.56} position={[0, MODEL_B + 0.012, 0.75]} />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Context：多层玻璃薄片 + 压框导柱                                      */
/* ------------------------------------------------------------------ */

const CTX_BASE = plateGeometry(1.5, 1.1, 0.05, 0.06, 0.014);
const CTX_DECK = plateGeometry(1.26, 0.86, 0.012, 0.04, 0.006);
const CTX_CLAMP_SIDE = plateGeometry(0.15, 0.98, 0.03, 0.03, 0.01);
const CTX_CLAMP_REAR = plateGeometry(1.42, 0.15, 0.03, 0.03, 0.01);
const CTX_SHEET = plateGeometry(1.12, 0.64, 0.016, 0.04, 0.008);
const CTX_STRIP = new THREE.BoxGeometry(0.52, 0.012, 0.026);
const CTX_CLIP = new THREE.BoxGeometry(0.07, 0.03, 0.042);
const CTX_SHEET_LEVELS = [-0.325, -0.19, -0.055, 0.08, 0.215];
const CTX_POSTS: Vec3[] = [
  [-0.645, 0.42],
  [0.645, 0.42],
  [-0.645, -0.42],
  [0.645, -0.42],
].map(([x, z]) => [x, 0, z] as Vec3);

function ContextBody({ accent }: { accent: string }) {
  const acc = useMemo(() => accentMaterials(accent), [accent]);
  const glass = useMemo(
    () =>
      (
        [
          ["#2b93bd", 0.42],
          ["#3aa6cd", 0.35],
          ["#57bcdc", 0.29],
          ["#7ad0e8", 0.23],
          ["#a0e0f2", 0.19],
        ] as const
      ).map(([color, opacity]) => glassMaterial(color, opacity)),
    [],
  );
  const sheets = useRef<Array<THREE.Group | null>>([]);
  const frameBolts: InstanceItem[] = useMemo(
    () => [
      { p: [-0.645, 0.43, 0.42], s: 0.7 },
      { p: [0.645, 0.43, 0.42], s: 0.7 },
      { p: [-0.645, 0.43, -0.42], s: 0.7 },
      { p: [0.645, 0.43, -0.42], s: 0.7 },
      { p: [0, 0.43, -0.42], s: 0.7 },
    ],
    [],
  );

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    sheets.current.forEach((group, index) => {
      if (!group) return;
      group.position.y = CTX_SHEET_LEVELS[index] + Math.sin(t * 0.85 + index * 0.9) * 0.014;
      group.position.z = (index - 2) * 0.05 + Math.sin(t * 0.5 + index * 1.3) * 0.018;
    });
  });

  const postGeometry = useMemo(() => new THREE.CylinderGeometry(0.03, 0.03, 0.8, 20), []);
  const collarGeometry = useMemo(
    () => turnedGeometry([[0, 0], [0.055, 0], [0.055, 0.034], [0.042, 0.044], [0, 0.044]], 28),
    [],
  );
  const collarItems: InstanceItem[] = CTX_POSTS.map(([x, , z]) => ({ p: [x, -0.422, z] }));
  const postItems: InstanceItem[] = CTX_POSTS.map(([x, , z]) => ({ p: [x, -0.022, z] }));

  return (
    <group>
      <mesh geometry={CTX_BASE} position={[0, -0.461, 0]} rotation={[-Math.PI / 2, 0, 0]} material={MAT.shell} castShadow receiveShadow />
      <mesh geometry={CTX_DECK} position={[0, -0.416, 0]} rotation={[-Math.PI / 2, 0, 0]} material={MAT.gunmetal} />
      {/* 导柱与法兰 */}
      <Instanced geometry={postGeometry} material={MAT.chrome} items={postItems} />
      <Instanced geometry={collarGeometry} material={MAT.gunmetal} items={collarItems} />
      {/* 顶部分体压条：两侧 + 后侧，前侧敞开露出玻璃叠层 */}
      <mesh geometry={CTX_CLAMP_SIDE} position={[-0.645, 0.403, 0]} rotation={[-Math.PI / 2, 0, 0]} material={MAT.brushed} castShadow receiveShadow />
      <mesh geometry={CTX_CLAMP_SIDE} position={[0.645, 0.403, 0]} rotation={[-Math.PI / 2, 0, 0]} material={MAT.brushed} castShadow receiveShadow />
      <mesh geometry={CTX_CLAMP_REAR} position={[0, 0.403, -0.42]} rotation={[-Math.PI / 2, 0, 0]} material={MAT.brushed} castShadow receiveShadow />
      <BoltSet items={frameBolts} material={MAT.chrome} />
      {/* 导柱内侧灯条 */}
      {CTX_POSTS.map(([x, , z]) => (
        <mesh key={`${x}-${z}`} position={[x * 0.955, 0.0, z * 0.9]} material={acc.lamp}>
          <boxGeometry args={[0.012, 0.5, 0.012]} />
        </mesh>
      ))}
      {/* 五层玻璃薄片 */}
      {CTX_SHEET_LEVELS.map((level, index) => (
        <group
          key={level}
          ref={(node) => {
            sheets.current[index] = node;
          }}
          position={[0, level, (index - 2) * 0.05]}
        >
          <mesh geometry={CTX_SHEET} rotation={[-Math.PI / 2, 0, 0]} material={glass[index]} renderOrder={2} />
          {/* 玻片前缘的磨砂标签条与金属夹 */}
          <mesh geometry={CTX_STRIP} position={[0.26, 0.022, 0.305]} material={index % 2 === 0 ? acc.painted : acc.anodized} renderOrder={3} />
          <mesh geometry={CTX_CLIP} position={[-0.05, 0.022, 0.303]} material={MAT.gunmetal} renderOrder={3} />
        </group>
      ))}
      <NameTag code="C-03" title="Context" accent={accent} w={0.56} position={[0, -0.411, 0.452]} />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Session：可抽取的存储卡匣                                            */
/* ------------------------------------------------------------------ */

const SESSION_BASE = plateGeometry(1.4, 1.12, 0.05, 0.06, 0.014);
const SESSION_DECK = plateGeometry(1.22, 0.94, 0.014, 0.04, 0.006);
const SESSION_WALL = plateGeometry(0.82, 0.42, 0.05, 0.035, 0.012);
const SESSION_REAR = plateGeometry(0.98, 0.42, 0.05, 0.04, 0.012);
const SESSION_COVER = plateGeometry(0.9, 0.44, 0.03, 0.04, 0.012);
const SESSION_CARD = plateGeometry(0.78, 0.96, 0.028, 0.04, 0.01);
const SESSION_PAD = new THREE.BoxGeometry(0.05, 0.006, 0.085);
const SESSION_PADS: InstanceItem[] = Array.from({ length: 8 }, (_, i) => ({
  p: [-0.245 + i * 0.07, 0.029, 0.37],
}));

function sessionLabelTexture() {
  return canvasTexture("session-card-label", 512, 256, (ctx, w, h) => {
    ctx.fillStyle = "#f6f6f4";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#c9ccd1";
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = "#e2578b";
    ctx.fillRect(0, 0, w, 62);
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 34px 'Segoe UI', Arial, sans-serif";
    ctx.textBaseline = "middle";
    ctx.fillText("SESSION", 26, 33);
    ctx.font = "600 24px Consolas, 'Courier New', monospace";
    ctx.textAlign = "right";
    ctx.fillText("LOG-04", w - 26, 33);
    ctx.textAlign = "left";
    ctx.fillStyle = "#2b3038";
    ctx.font = "600 24px Consolas, 'Courier New', monospace";
    ["task     append-only", "event#   0006", "state    final"].forEach((line, index) => {
      ctx.fillText(line, 28, 104 + index * 40);
    });
    ctx.fillStyle = "#8a929d";
    ctx.font = "500 18px Consolas, 'Courier New', monospace";
    ctx.fillText("REMOVABLE LOG CARD  ·  DO NOT FORMAT", 28, h - 26);
  });
}

function SessionBody({ accent }: { accent: string }) {
  const acc = useMemo(() => accentMaterials(accent), [accent]);
  const card = useRef<THREE.Group>(null);
  const label = useMemo(() => sessionLabelTexture(), []);
  const coverBolts: InstanceItem[] = [
    { p: [-0.38, 0.058, -0.41], s: 0.6 },
    { p: [0.38, 0.058, -0.41], s: 0.6 },
    { p: [-0.38, 0.058, -0.08], s: 0.6 },
    { p: [0.38, 0.058, -0.08], s: 0.6 },
  ];
  const wallBolts: InstanceItem[] = [
    { p: [0.51, -0.08, -0.34], r: FACE_ROT.right, s: 0.62 },
    { p: [0.51, -0.08, 0.1], r: FACE_ROT.right, s: 0.62 },
    { p: [-0.51, -0.08, -0.34], r: FACE_ROT.left, s: 0.62 },
    { p: [-0.51, -0.08, 0.1], r: FACE_ROT.left, s: 0.62 },
  ];

  useFrame(({ clock }) => {
    if (!card.current) return;
    card.current.position.z = 0.16 + Math.sin(clock.elapsedTime * 0.55) * 0.045;
  });

  return (
    <group>
      <mesh geometry={SESSION_BASE} position={[0, -0.461, 0]} rotation={[-Math.PI / 2, 0, 0]} material={MAT.shell} castShadow receiveShadow />
      <mesh geometry={SESSION_DECK} position={[0, -0.416, 0]} rotation={[-Math.PI / 2, 0, 0]} material={MAT.gunmetal} />
      {/* 卡匣外壳：左右墙 + 后墙 + 顶盖 */}
      <mesh geometry={SESSION_WALL} position={[-0.47, -0.212, -0.05]} rotation={[0, Math.PI / 2, 0]} material={MAT.brushed} castShadow receiveShadow />
      <mesh geometry={SESSION_WALL} position={[0.47, -0.212, -0.05]} rotation={[0, Math.PI / 2, 0]} material={MAT.brushed} castShadow receiveShadow />
      <mesh geometry={SESSION_REAR} position={[0, -0.212, -0.46]} material={MAT.shellCool} castShadow />
      <mesh geometry={SESSION_COVER} position={[0, 0.028, -0.24]} rotation={[-Math.PI / 2, 0, 0]} material={MAT.shell} castShadow receiveShadow />
      <BoltSet items={coverBolts} material={MAT.chrome} />
      <BoltSet items={wallBolts} material={MAT.chrome} />
      {/* 卡口导轨 */}
      {[-0.33, 0.33].map((x) => (
        <mesh key={x} position={[x, -0.396, 0.02]} rotation={[Math.PI / 2, 0, 0]} material={MAT.chrome}>
          <cylinderGeometry args={[0.013, 0.013, 0.84, 14]} />
        </mesh>
      ))}
      {/* 可抽取存储卡 */}
      <group ref={card} position={[0, -0.35, 0.16]}>
        <mesh geometry={SESSION_CARD} rotation={[-Math.PI / 2, 0, 0]} material={MAT.shell} castShadow receiveShadow />
        <Decal texture={label} w={0.42} h={0.21} position={[-0.08, 0.030, -0.14]} opacity={0.96} />
        <Instanced geometry={SESSION_PAD} material={MAT.gold} items={SESSION_PADS} />
        {/* 玫红色边条 */}
        <mesh position={[0.35, 0.03, 0.02]} material={acc.anodized}>
          <boxGeometry args={[0.028, 0.006, 0.66]} />
        </mesh>
        {/* 写保护滑块 */}
        <mesh position={[-0.3, 0.03, 0.2]} material={MAT.gunmetal}>
          <boxGeometry args={[0.085, 0.02, 0.045]} />
        </mesh>
        {/* 拉手 */}
        <mesh position={[0, 0.062, 0.54]} rotation={[0, 0, Math.PI / 2]} material={MAT.chrome} castShadow>
          <cylinderGeometry args={[0.022, 0.022, 0.46, 18]} />
        </mesh>
        {[-0.17, 0.17].map((x) => (
          <mesh key={x} position={[x, 0.05, 0.5]} rotation={[Math.PI / 2, 0, 0]} material={MAT.chrome}>
            <cylinderGeometry args={[0.016, 0.016, 0.07, 14]} />
          </mesh>
        ))}
      </group>
      {/* 弹出按钮 + 状态灯 */}
      <group position={[0.5, -0.422, 0.42]}>
        <mesh position={[0, 0.012, 0]} material={MAT.brass}>
          <torusGeometry args={[0.07, 0.014, 10, 32]} />
        </mesh>
        <mesh position={[0, 0.02, 0]} material={acc.painted} castShadow>
          <cylinderGeometry args={[0.055, 0.06, 0.045, 28]} />
        </mesh>
        <mesh position={[0, 0.043, 0]} material={acc.lamp}>
          <cylinderGeometry args={[0.02, 0.02, 0.004, 16]} />
        </mesh>
      </group>
      <Led position={[0.32, -0.42, 0.47]} color={accent} radius={0.022} />
      <Led position={[0.38, -0.42, 0.47]} color="#5ee6a8" radius={0.018} />
      <NameTag code="S-05" title="Session" accent={accent} w={0.46} position={[-0.16, -0.41, 0.465]} />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Tools：微型机械工具舱                                                */
/* ------------------------------------------------------------------ */

const TOOLS_BASE = plateGeometry(1.62, 1.36, 0.05, 0.07, 0.014);
const TOOLS_FRAME = framePlateGeometry(1.5, 1.18, 0.06, 0.05, 0.075, 0.014);
const TOOLS_MAT = plateGeometry(1.36, 1.04, 0.014, 0.05, 0.006);
const TOOLS_M = -0.394; // 防滑垫上表面
const TOOLS_WRENCH = (() => {
  const geo = createWrenchGeometry();
  geo.translate(0.04, 0, -0.014);
  return geo;
})();
const TOOLS_BIG_GEAR = gearGeometry(0.21, 18, 0.036, 0.05, 0.34, 0.006);
const TOOLS_SMALL_GEAR = gearGeometry(0.135, 11, 0.034, 0.05, 0.34, 0.006);
const TOOLS_NUT = hexPrismGeometry(0.08, 0.05, 0.006);
const TOOLS_NUT_SMALL = hexPrismGeometry(0.064, 0.042, 0.005);

const TOOLS_SCREW_HANDLE = turnedGeometry(
  [
    [0, 0],
    [0.06, 0],
    [0.074, 0.02],
    [0.074, 0.05],
    [0.062, 0.068],
    [0.074, 0.088],
    [0.062, 0.108],
    [0.074, 0.128],
    [0.062, 0.148],
    [0.07, 0.17],
    [0.06, 0.19],
    [0.032, 0.2],
    [0, 0.2],
  ],
  28,
);

function ToolsBody({ accent }: { accent: string }) {
  const acc = useMemo(() => accentMaterials(accent), [accent]);
  const bigGear = useRef<THREE.Group>(null);
  const smallGear = useRef<THREE.Group>(null);
  const shoulder = useRef<THREE.Group>(null);
  const elbow = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (bigGear.current) bigGear.current.rotation.y = t * 0.35;
    if (smallGear.current) smallGear.current.rotation.y = -t * 0.35 * (18 / 11) + 0.3;
    if (shoulder.current) shoulder.current.rotation.y = -0.3 + Math.sin(t * 0.7) * 0.3;
    if (elbow.current) elbow.current.rotation.y = 0.85 + Math.sin(t * 0.7 + 0.9) * 0.38;
  });

  return (
    <group>
      <mesh geometry={TOOLS_BASE} position={[0, -0.461, 0]} rotation={[-Math.PI / 2, 0, 0]} material={MAT.shell} castShadow receiveShadow />
      <mesh geometry={TOOLS_MAT} position={[0, -0.408, -0.05]} rotation={[-Math.PI / 2, 0, 0]} material={MAT.rubber} receiveShadow />
      <mesh geometry={TOOLS_FRAME} position={[0, -0.383, -0.05]} rotation={[-Math.PI / 2, 0, 0]} material={MAT.brushed} castShadow receiveShadow />

      {/* 扳手 */}
      <group position={[-0.26, -0.366, 0.22]} rotation={[0, 0.55, 0]}>
        <mesh geometry={TOOLS_WRENCH} rotation={[-Math.PI / 2, 0, 0]} scale={1.35} material={MAT.chrome} castShadow />
      </group>

      {/* 螺丝刀 */}
      <group position={[-0.6, -0.322, -0.38]} rotation={[Math.PI / 2, 1.47, 0]}>
        <mesh geometry={TOOLS_SCREW_HANDLE} material={acc.painted} castShadow />
        <mesh position={[0, 0.41, 0]} material={MAT.chrome} castShadow>
          <cylinderGeometry args={[0.018, 0.018, 0.42, 16]} />
        </mesh>
        <mesh position={[0, 0.63, 0]} material={MAT.chrome}>
          <boxGeometry args={[0.055, 0.05, 0.016]} />
        </mesh>
        <mesh position={[0, 0.02, 0]} material={MAT.brass}>
          <torusGeometry args={[0.076, 0.01, 8, 28]} />
        </mesh>
      </group>

      {/* 啮合齿轮组 */}
      <group ref={bigGear} position={[0.26, -0.363, -0.16]}>
        <mesh geometry={TOOLS_BIG_GEAR} rotation={[-Math.PI / 2, 0, 0]} material={MAT.silver} castShadow />
        <mesh position={[0, 0.036, 0]} material={MAT.brass}>
          <cylinderGeometry args={[0.05, 0.05, 0.03, 20]} />
        </mesh>
      </group>
      <group ref={smallGear} position={[0.44, -0.363, -0.4]}>
        <mesh geometry={TOOLS_SMALL_GEAR} rotation={[-Math.PI / 2, 0, 0]} material={MAT.brass} castShadow />
        <mesh position={[0, 0.036, 0]} material={MAT.gunmetal}>
          <cylinderGeometry args={[0.035, 0.035, 0.025, 18]} />
        </mesh>
      </group>

      {/* 六角螺母 */}
      <mesh geometry={TOOLS_NUT} position={[0.58, TOOLS_M + 0.026, 0.02]} rotation={[-Math.PI / 2, 0.4, 0]} material={MAT.brass} castShadow />
      <mesh geometry={TOOLS_NUT_SMALL} position={[0.5, TOOLS_M + 0.022, 0.15]} rotation={[-Math.PI / 2, 0.1, 0]} material={MAT.silver} castShadow />

      {/* 微型机械臂 */}
      <group position={[0.52, TOOLS_M, 0.3]}>
        <mesh position={[0, 0.03, 0]} material={MAT.gunmetal} castShadow>
          <cylinderGeometry args={[0.085, 0.095, 0.06, 24]} />
        </mesh>
        <mesh position={[0, 0.064, 0]} material={MAT.brass}>
          <cylinderGeometry args={[0.052, 0.052, 0.012, 20]} />
        </mesh>
        <group ref={shoulder} position={[0, 0.065, 0]} rotation={[0, 2.55, 0]}>
          <mesh position={[0, 0.02, 0]} material={MAT.chrome}>
            <cylinderGeometry args={[0.032, 0.032, 0.075, 18]} />
          </mesh>
          <mesh position={[0.115, 0.028, 0]} rotation={[-Math.PI / 2, 0, 0]} material={MAT.silver} castShadow>
            <boxGeometry args={[0.23, 0.055, 0.028]} />
          </mesh>
          <group ref={elbow} position={[0.23, 0, 0]} rotation={[0, 0.85, 0]}>
            <mesh position={[0, 0.028, 0]} material={MAT.chrome}>
              <cylinderGeometry args={[0.026, 0.026, 0.07, 16]} />
            </mesh>
            <mesh position={[0.095, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} material={MAT.silver} castShadow>
              <boxGeometry args={[0.19, 0.045, 0.024]} />
            </mesh>
            <mesh position={[0.2, 0.03, 0.028]} rotation={[-Math.PI / 2, 0, 0]} material={acc.anodized}>
              <boxGeometry args={[0.07, 0.028, 0.02]} />
            </mesh>
            <mesh position={[0.2, 0.03, -0.028]} rotation={[-Math.PI / 2, 0, 0]} material={acc.anodized}>
              <boxGeometry args={[0.07, 0.028, 0.02]} />
            </mesh>
          </group>
        </group>
      </group>

      <NameTag code="T-04" title="Tools" accent={accent} w={0.48} position={[0, -0.411, 0.61]} />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Permission：机械锁安全舱                                             */
/* ------------------------------------------------------------------ */

const PERM_PLINTH = plateGeometry(1.64, 1.5, 0.055, 0.07, 0.016);
const PERM_DECK = plateGeometry(1.44, 1.3, 0.02, 0.05, 0.01);
const VAULT_BODY = plateGeometry(1.06, 0.9, 0.78, 0.06, 0.028);
const VAULT_SEAM = plateGeometry(1.0, 0.86, 0.02, 0.05, 0.006);
const VAULT_DOOR = plateGeometry(0.98, 0.84, 0.05, 0.055, 0.02);
const VAULT_CAP = plateGeometry(0.72, 0.56, 0.02, 0.05, 0.008);
const PERM_WHEEL = gearGeometry(0.2, 40, 0.016, 0.045, 0, 0.004);
const PERM_SPOKE = new THREE.BoxGeometry(0.3, 0.042, 0.03);
const PERM_BOLT_GEO = new THREE.BoxGeometry(0.012, 0.03, 0.004).translate(0, 0.018, 0);

const PERM_DOOR_BOLTS: InstanceItem[] = [
  [-0.42, 0.41],
  [0.42, 0.41],
  [-0.42, -0.255],
  [0.42, -0.255],
].map(([x, y]) => ({ p: [x as number, y as number, 0.417], r: FACE_ROT.front, s: 0.66 }));

const PERM_DOOR_TICKS: InstanceItem[] = Array.from({ length: 24 }, (_, i) => {
  const a = (i / 24) * Math.PI * 2;
  return {
    p: [-0.14 + Math.cos(a) * 0.275, 0.1 + Math.sin(a) * 0.275, 0.418],
    r: [0, 0, a - Math.PI / 2] as Euler3,
  };
});

const PERM_DIAL_TICKS: InstanceItem[] = Array.from({ length: 20 }, (_, i) => {
  const a = (i / 20) * Math.PI * 2;
  return {
    p: [Math.cos(a) * 0.084, Math.sin(a) * 0.084, 0.075],
    r: [0, 0, a - Math.PI / 2] as Euler3,
    s: i % 5 === 0 ? ([1.2, 1.35, 1] as Vec3) : 1,
  };
});

function PermissionBody({ accent }: { accent: string }) {
  const acc = useMemo(() => accentMaterials(accent), [accent]);
  const dial = useRef<THREE.Group>(null);
  const handle = useRef<THREE.Group>(null);
  const beacon = useRef<THREE.Mesh>(null);
  const beaconMat = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffb43c").multiplyScalar(2) }), []);
  const beaconBase = useMemo(() => new THREE.Color("#ffb43c").multiplyScalar(1.8), []);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (dial.current) dial.current.rotation.z = Math.sin(t * 0.45) * 0.7;
    if (handle.current) handle.current.rotation.z = Math.sin(t * 0.35 + 1.2) * 0.24;
    if (beaconMat) {
      const wave = 0.5 + Math.sin(t * 2.2) * 0.5;
      beaconMat.color.copy(beaconBase).multiplyScalar(0.9 + wave * 1.1);
    }
  });

  return (
    <group>
      <mesh geometry={PERM_PLINTH} position={[0, -0.4565, 0]} rotation={[-Math.PI / 2, 0, 0]} material={MAT.gunmetal} castShadow receiveShadow />
      <mesh geometry={PERM_DECK} position={[0, -0.393, 0]} rotation={[-Math.PI / 2, 0, 0]} material={MAT.brushed} castShadow receiveShadow />
      {/* 舱体 */}
      <mesh geometry={VAULT_BODY} position={[0, 0.077, -0.07]} material={MAT.shell} castShadow receiveShadow />
      <mesh geometry={VAULT_CAP} position={[-0.06, 0.545, -0.07]} rotation={[-Math.PI / 2, 0, 0]} material={MAT.brushed} castShadow />
      <BoltSet
        items={[
          { p: [-0.34, 0.563, -0.26], s: 0.55 },
          { p: [0.28, 0.563, -0.26], s: 0.55 },
          { p: [-0.34, 0.563, 0.08], s: 0.55 },
          { p: [0.28, 0.563, 0.08], s: 0.55 },
        ]}
        material={MAT.chrome}
      />
      {/* 门缝暗槽 + 不锈钢门板 */}
      <mesh geometry={VAULT_SEAM} position={[0, 0.077, 0.322]} material={MAT.recess} />
      <mesh geometry={VAULT_DOOR} position={[0, 0.077, 0.372]} material={MAT.brushed} castShadow receiveShadow />
      <BoltSet items={PERM_DOOR_BOLTS} material={MAT.chrome} />

      {/* 铰链 */}
      {[0.36, -0.2].map((y) => (
        <group key={y} position={[-0.515, y, 0.36]}>
          <mesh material={MAT.chrome} castShadow>
            <cylinderGeometry args={[0.034, 0.034, 0.18, 18]} />
          </mesh>
          <mesh position={[0, 0.07, 0]} material={MAT.brass}>
            <cylinderGeometry args={[0.042, 0.042, 0.025, 18]} />
          </mesh>
          <mesh position={[0, -0.07, 0]} material={MAT.brass}>
            <cylinderGeometry args={[0.042, 0.042, 0.025, 18]} />
          </mesh>
          <mesh position={[0.035, 0, -0.06]} material={MAT.gunmetal}>
            <boxGeometry args={[0.06, 0.13, 0.13]} />
          </mesh>
        </group>
      ))}

      {/* 刻度环（门板上） */}
      <Instanced geometry={PERM_BOLT_GEO} material={MAT.blackMetal} items={PERM_DOOR_TICKS} castShadow={false} />

      {/* 机械密码转盘 */}
      <group position={[-0.14, 0.1, 0.417]}>
        <mesh position={[0, 0, 0.006]} material={MAT.chrome}>
          <torusGeometry args={[0.218, 0.02, 12, 56]} />
        </mesh>
        <group ref={dial}>
          <mesh geometry={PERM_WHEEL} position={[0, 0, 0.03]} material={MAT.gunmetal} castShadow />
          <mesh position={[0, 0, 0.05]} rotation={[Math.PI / 2, 0, 0]} material={MAT.brass} castShadow>
            <cylinderGeometry args={[0.125, 0.125, 0.04, 36]} />
          </mesh>
          <Instanced geometry={PERM_BOLT_GEO} material={MAT.blackMetal} items={PERM_DIAL_TICKS} castShadow={false} />
          <mesh position={[0, 0.082, 0.076]} material={acc.painted}>
            <boxGeometry args={[0.016, 0.042, 0.006]} />
          </mesh>
          <mesh position={[0, 0, 0.085]} rotation={[Math.PI / 2, 0, 0]} material={MAT.chrome}>
            <cylinderGeometry args={[0.026, 0.03, 0.03, 20]} />
          </mesh>
        </group>
      </group>

      {/* 三辐把手 */}
      <group position={[0.3, 0.06, 0.417]}>
        <group ref={handle}>
          <mesh position={[0, 0, 0.028]} rotation={[Math.PI / 2, 0, 0]} material={MAT.chrome} castShadow>
            <cylinderGeometry args={[0.07, 0.075, 0.05, 28]} />
          </mesh>
          <mesh position={[0, 0, 0.03]} material={MAT.chrome}>
            <torusGeometry args={[0.2, 0.02, 10, 40]} />
          </mesh>
          {[0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map((angle) => (
            <group key={angle} rotation={[0, 0, angle + 0.5]}>
              <mesh geometry={PERM_SPOKE} position={[0.115, 0, 0.03]} material={MAT.silver} castShadow />
            </group>
          ))}
        </group>
        <mesh position={[0, 0, 0.06]} rotation={[Math.PI / 2, 0, 0]} material={MAT.brass}>
          <cylinderGeometry args={[0.03, 0.03, 0.035, 20]} />
        </mesh>
      </group>

      {/* 锁孔黄铜片 */}
      <group position={[-0.14, -0.25, 0.417]}>
        <mesh geometry={plateGeometry(0.11, 0.155, 0.01, 0.028, 0.004)} position={[0, 0, 0.006]} material={MAT.brass} />
        <mesh position={[0, 0.02, 0.013]} material={MAT.blackMetal}>
          <cylinderGeometry args={[0.022, 0.022, 0.004, 20]} />
        </mesh>
        <mesh position={[0, -0.008, 0.013]} material={MAT.blackMetal}>
          <boxGeometry args={[0.02, 0.048, 0.004]} />
        </mesh>
      </group>

      {/* 右侧锁舌 */}
      {[0.3, -0.12].map((y) => (
        <mesh key={y} position={[0.5, y, 0.372]} rotation={[0, 0, Math.PI / 2]} material={MAT.chrome} castShadow>
          <cylinderGeometry args={[0.028, 0.028, 0.075, 16]} />
        </mesh>
      ))}

      {/* 琥珀色脉冲信标 */}
      <group position={[0.36, 0.527, 0.06]}>
        <mesh position={[0, 0.016, 0]} material={MAT.gunmetal}>
          <cylinderGeometry args={[0.065, 0.072, 0.032, 24]} />
        </mesh>
        <mesh ref={beacon} position={[0, 0.032, 0]} material={beaconMat}>
          <sphereGeometry args={[0.052, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
      </group>

      {/* 前缘状态灯 + 铭牌 */}
      <Led position={[-0.52, -0.373, 0.44]} color={accent} radius={0.024} />
      <Led position={[-0.44, -0.373, 0.44]} color="#5ee6a8" radius={0.02} />
      <NameTag code="P-06" title="Permission" accent={accent} w={0.62} position={[0.12, -0.362, 0.54]} />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Orchestration：多个相互连接的微型核心                                  */
/* ------------------------------------------------------------------ */

const ORBIT_ACCENTS = ["#10a3c4", "#7a5cf0", "#e9a11b", "#14a37a"];
const ORBIT_MATS = ORBIT_ACCENTS.map((color) => accentMaterials(color));
const ORCH_BASE = turnedGeometry(
  [
    [0, 0],
    [0.95, 0],
    [0.95, 0.05],
    [0.905, 0.082],
    [0.8, 0.082],
    [0.8, 0.1],
    [0, 0.1],
  ],
  72,
);
const ORCH_DECK = turnedGeometry(
  [
    [0, 0],
    [0.78, 0],
    [0.78, 0.03],
    [0.75, 0.052],
    [0, 0.052],
  ],
  60,
);
const ORCH_HUB = turnedGeometry(
  [
    [0, 0],
    [0.3, 0],
    [0.3, 0.05],
    [0.26, 0.085],
    [0.26, 0.43],
    [0.285, 0.455],
    [0.285, 0.5],
    [0.235, 0.545],
    [0.12, 0.56],
    [0, 0.56],
  ],
  52,
);
const ORCH_CAP = turnedGeometry(
  [
    [0, 0],
    [0.16, 0],
    [0.16, 0.018],
    [0.135, 0.03],
    [0, 0.03],
  ],
  36,
);
const ORCH_CANISTER = turnedGeometry(
  [
    [0, 0],
    [0.1, 0],
    [0.118, 0.016],
    [0.118, 0.214],
    [0.1, 0.23],
    [0, 0.23],
  ],
  32,
);
const ORCH_CAP_BOTTOM = turnedGeometry(
  [
    [0, 0],
    [0.1, 0],
    [0.125, 0.012],
    [0.125, 0.03],
    [0, 0.03],
  ],
  32,
);
const ORCH_D = -0.348; // 台面上表面
const ORCH_ATOM_ANGLES = [Math.PI / 4, (Math.PI * 3) / 4, (Math.PI * 5) / 4, (Math.PI * 7) / 4];

function OrchestrationBody({ accent }: { accent: string }) {
  const acc = useMemo(() => accentMaterials(accent), [accent]);
  const rotor = useRef<THREE.Group>(null);
  const sats = useRef<Array<THREE.Group | null>>([]);
  const hubLed = useRef<THREE.Mesh>(null);
  const hubBand = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (rotor.current) rotor.current.rotation.y = t * 0.24;
    sats.current.forEach((group, index) => {
      if (!group) return;
      group.position.y = -0.03 + Math.sin(t * 1.15 + index * 1.5) * 0.022;
    });
    if (hubLed.current) {
      const s = 1 + Math.sin(t * 2.4) * 0.18;
      hubLed.current.scale.setScalar(s);
    }
  });

  const supportPosts = ORCH_ATOM_ANGLES.map((a) => ({
    p: [Math.cos(a) * 0.56, ORCH_D + 0.105, Math.sin(a) * 0.56] as Vec3,
  }));

  return (
    <group>
      <mesh geometry={ORCH_BASE} position={[0, -0.5, 0]} material={MAT.gunmetal} castShadow receiveShadow />
      <TickRing radius={0.86} y={-0.418} count={36} length={0.045} width={0.011} material={MAT.silver} longEvery={9} />
      <mesh geometry={ORCH_DECK} position={[0, -0.4, 0]} material={MAT.brushed} castShadow receiveShadow />
      <RingBolts radius={0.7} y={ORCH_D} count={6} phase={Math.PI / 6} scale={0.7} />
      {/* 中央核心柱 */}
      <mesh geometry={ORCH_HUB} position={[0, ORCH_D, 0]} material={MAT.ceramic} castShadow receiveShadow />
      <mesh ref={hubBand} position={[0, ORCH_D + 0.32, 0]} rotation={[Math.PI / 2, 0, 0]} material={acc.anodized} castShadow>
        <torusGeometry args={[0.268, 0.02, 12, 56]} />
      </mesh>
      <mesh geometry={ORCH_CAP} position={[0, ORCH_D + 0.56, 0]} material={MAT.chrome} castShadow />
      <mesh ref={hubLed} position={[0, ORCH_D + 0.595, 0]} material={acc.lamp}>
        <sphereGeometry args={[0.045, 16, 12]} />
      </mesh>
      <Led position={[0, ORCH_D + 0.38, 0.258]} rotation={FACE_ROT.front} color={accent} radius={0.024} />
      {/* 固定导轨环 + 支柱 */}
      <mesh position={[0, -0.16, 0]} rotation={[Math.PI / 2, 0, 0]} material={MAT.chrome}>
        <torusGeometry args={[0.56, 0.014, 10, 80]} />
      </mesh>
      <Instanced
        geometry={new THREE.CylinderGeometry(0.012, 0.012, 0.19, 12)}
        material={MAT.silver}
        items={supportPosts}
      />
      {/* 旋转卫星核心组 */}
      <group ref={rotor}>
        {ORCH_ATOM_ANGLES.map((angle, index) => {
          const m = ORBIT_MATS[index];
          const cos = Math.cos(angle);
          const sin = Math.sin(angle);
          return (
            <group key={angle} rotation={[0, -angle, 0]}>
              {/* 金色连臂 */}
              <mesh position={[0.4, -0.085, 0]} material={MAT.brass} castShadow>
                <boxGeometry args={[0.3, 0.028, 0.03]} />
              </mesh>
              <mesh position={[0.265, -0.085, 0]} material={MAT.gunmetal}>
                <boxGeometry args={[0.05, 0.06, 0.055]} />
              </mesh>
              <group
                ref={(node) => {
                  sats.current[index] = node;
                }}
                position={[cos * 0.56, -0.03, sin * 0.56]}
              >
                <mesh geometry={ORCH_CANISTER} position={[0, -0.155, 0]} material={m.anodized} castShadow />
                <mesh geometry={ORCH_CAP_BOTTOM} position={[0, -0.185, 0]} material={MAT.silver} castShadow />
                <mesh position={[0, 0.078, 0]} material={MAT.silver} castShadow>
                  <cylinderGeometry args={[0.125, 0.125, 0.03, 32]} />
                </mesh>
                <mesh position={[0, 0.108, 0]} material={MAT.chrome}>
                  <cylinderGeometry args={[0.05, 0.06, 0.03, 24]} />
                </mesh>
                <mesh position={[0, -0.035, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.lamp}>
                  <torusGeometry args={[0.121, 0.011, 10, 40]} />
                </mesh>
                <mesh position={[0, 0.13, 0]} material={m.lamp}>
                  <sphereGeometry args={[0.022, 12, 10]} />
                </mesh>
                <mesh position={[0, 0.0, 0.12]} material={MAT.brass}>
                  <boxGeometry args={[0.06, 0.05, 0.02]} />
                </mesh>
              </group>
            </group>
          );
        })}
      </group>
      <NameTag code="O-07" title="Orchestration" accent={accent} w={0.44} position={[0, ORCH_D + 0.012, 0.665]} />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Host：微型终端控制台                                                 */
/* ------------------------------------------------------------------ */

const HOST_BASE = plateGeometry(1.6, 1.12, 0.06, 0.07, 0.016);
const HOST_DECK = plateGeometry(1.4, 0.96, 0.014, 0.05, 0.006);
const HOST_NECK = plateGeometry(1.26, 0.46, 0.14, 0.06, 0.022);
const HOST_BEZEL = plateGeometry(1.18, 0.74, 0.05, 0.06, 0.022);
const HOST_KEY = plateGeometry(0.09, 0.076, 0.026, 0.014, 0.007);
const HOST_GRILLE_BACK = plateGeometry(0.17, 0.36, 0.01, 0.02, 0.004);
const HOST_K = -0.38; // 面板上表面
const HOST_KEY_ITEMS: InstanceItem[] = (() => {
  const items: InstanceItem[] = [];
  const rows = [0.09, 0.18, 0.27, 0.36];
  for (let r = 0; r < rows.length; r += 1) {
    for (let c = 0; c < 10; c += 1) {
      if (r === 0 && c === 0) continue;
      items.push({
        p: [-0.486 + c * 0.108, HOST_K + 0.021, rows[r]],
        r: [-Math.PI / 2, 0, 0],
      });
    }
  }
  return items;
})();
const HOST_GRILLE_PANEL = grilleGeometry(0.15, 0.34, 2, 0.014, 0.02, 0.004);

function HostBody({ accent }: { accent: string }) {
  const acc = useMemo(() => accentMaterials(accent), [accent]);
  const term = terminalTexture();
  const cursor = useRef<THREE.Mesh>(null);
  const screenLight = useRef<THREE.PointLight>(null);
  const overlay = useMemo(() => glassMaterial("#ffffff", 0.07), []);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (cursor.current) cursor.current.visible = Math.sin(t * 4.2) > -0.25;
    if (screenLight.current) screenLight.current.intensity = 0.42 + Math.sin(t * 7.3) * 0.04 + Math.sin(t * 1.3) * 0.05;
  });

  const bezelBolts: InstanceItem[] = [
    { p: [-0.535, 0.315, 0.048], r: FACE_ROT.front, s: 0.55 },
    { p: [0.535, 0.315, 0.048], r: FACE_ROT.front, s: 0.55 },
    { p: [-0.535, -0.315, 0.048], r: FACE_ROT.front, s: 0.55 },
    { p: [0.535, -0.315, 0.048], r: FACE_ROT.front, s: 0.55 },
  ];

  return (
    <group>
      <mesh geometry={HOST_BASE} position={[0, -0.454, 0]} rotation={[-Math.PI / 2, 0, 0]} material={MAT.shell} castShadow receiveShadow />
      <mesh geometry={HOST_DECK} position={[0, -0.394, 0.02]} rotation={[-Math.PI / 2, 0, 0]} material={MAT.gunmetal} />
      {/* 屏幕支座 */}
      <mesh geometry={HOST_NECK} position={[0, -0.17, -0.37]} material={MAT.shellCool} castShadow receiveShadow />
      {/* 屏幕 */}
      <group position={[0, 0.2, -0.27]} rotation={[-0.16, 0, 0]}>
        <mesh geometry={HOST_BEZEL} material={MAT.gunmetal} castShadow receiveShadow />
        {term ? (
          <mesh position={[0, 0, 0.049]}>
            <planeGeometry args={[1.04, 0.6]} />
            <meshBasicMaterial map={term} />
          </mesh>
        ) : null}
        <mesh position={[0, 0, 0.052]} material={overlay} renderOrder={5}>
          <planeGeometry args={[1.04, 0.6]} />
        </mesh>
        <mesh ref={cursor} position={[-0.468, -0.277, 0.051]} material={acc.lamp}>
          <planeGeometry args={[0.02, 0.026]} />
        </mesh>
        <BoltSet items={bezelBolts} material={MAT.chrome} />
        <pointLight ref={screenLight} position={[0, -0.04, 0.26]} color="#8fc7ff" intensity={0.42} distance={1.3} />
      </group>
      {/* 键帽阵列 */}
      <Instanced geometry={HOST_KEY} material={MAT.keycap} items={HOST_KEY_ITEMS} />
      <mesh geometry={HOST_KEY} position={[-0.486, HOST_K + 0.022, 0.09]} rotation={[-Math.PI / 2, 0, 0]} material={acc.painted} castShadow />
      {/* 黄铜旋钮 */}
      <group position={[0.612, HOST_K, 0.22]}>
        <mesh position={[0, 0.01, 0]} material={MAT.gunmetal}>
          <torusGeometry args={[0.062, 0.012, 8, 32]} />
        </mesh>
        <mesh position={[0, 0.035, 0]} material={MAT.brass} castShadow>
          <cylinderGeometry args={[0.045, 0.052, 0.05, 12]} />
        </mesh>
        <mesh position={[0, 0.062, 0]} material={MAT.gunmetal}>
          <cylinderGeometry args={[0.018, 0.022, 0.008, 16]} />
        </mesh>
      </group>
      {/* 左侧散热格栅 */}
      <mesh position={[-0.615, HOST_K + 0.008, 0.22]} rotation={[-Math.PI / 2, 0, 0]} material={MAT.gunmetal} castShadow>
        <primitive object={HOST_GRILLE_PANEL} attach="geometry" />
      </mesh>
      <mesh position={[-0.615, HOST_K - 0.002, 0.22]} rotation={[-Math.PI / 2, 0, 0]} material={MAT.recess}>
        <primitive object={HOST_GRILLE_BACK} attach="geometry" />
      </mesh>
      {/* 线缆 */}
      <Cable
        points={[
          [0.36, -0.3, -0.44],
          [0.52, -0.34, -0.52],
          [0.68, -0.41, -0.54],
          [0.78, -0.47, -0.62],
        ]}
        radius={0.028}
      />
      <mesh position={[0.36, -0.3, -0.44]} rotation={[Math.PI / 2, 0, 0.4]} material={MAT.brass}>
        <cylinderGeometry args={[0.038, 0.038, 0.06, 16]} />
      </mesh>
      {/* 前面板状态灯 */}
      <Led position={[0.46, -0.45, 0.558]} rotation={FACE_ROT.front} color="#5ee6a8" radius={0.018} />
      <Led position={[0.52, -0.45, 0.558]} rotation={FACE_ROT.front} color={accent} radius={0.018} />
      <NameTag code="H-08" title="Host" accent={accent} w={0.52} position={[0, -0.396, 0.46]} />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* 分发                                                                */
/* ------------------------------------------------------------------ */

export function ModuleBody({
  id,
  accent,
  active,
}: {
  id: ModuleId;
  accent: string;
  active: boolean;
}) {
  if (id === "loop") return <LoopBody active={active} />;
  if (id === "model") return <ModelBody accent={accent} />;
  if (id === "context") return <ContextBody accent={accent} />;
  if (id === "session") return <SessionBody accent={accent} />;
  if (id === "tools") return <ToolsBody accent={accent} />;
  if (id === "permission") return <PermissionBody accent={accent} />;
  if (id === "orchestration") return <OrchestrationBody accent={accent} />;
  return <HostBody accent={accent} />;
}
