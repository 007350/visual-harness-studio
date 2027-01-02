import { Layer, useMotion } from "./Motion.tsx";
import { ComputeDie, Printer, ToolArm, useReadout } from "./Instruments.tsx";
import { Reactor } from "./Reactor.tsx";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { createWrenchGeometry } from "../icons.tsx";
import type { ModuleId } from "../modules.ts";
import { CREAM, Model } from "./Platform.tsx";
import { MAT, accentMaterials, chipBoardTexture, decalTexture, glassMaterial, nameplateTexture, type Euler3, type Vec3 } from "./materials.ts";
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
        <mesh position={[0, 0, 0.0145]}>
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
function LoopBody({ active, step }: { active: boolean; step: number }) {
  const accent = "#2f7fe0";
  const acc = useMemo(() => accentMaterials(accent), []);
  const podAngles = [Math.PI / 4, (Math.PI * 3) / 4, (Math.PI * 5) / 4, (Math.PI * 7) / 4];

  return (
    <group>
      {/* 下座：石墨色回转底座 */}
      <mesh geometry={LOOP_PLINTH} position={[0, -0.5, 0]} material={MAT.gunmetal} castShadow receiveShadow />
      {/* 底座顶面刻度环 */}
      <TickRing radius={1.0} y={-0.427} count={72} length={0.07} width={0.012} material={MAT.chrome} longEvery={6} />
      <mesh geometry={LOOP_DECOR_RING} position={[0, -0.427, 0]} rotation={[Math.PI / 2, 0, 0]} material={acc.anodized} />
      <Layer height={0.32}>
        {/* 银色台面 */}
        <mesh geometry={LOOP_DECK} position={[0, -0.43, 0]} material={MAT.brushed} castShadow receiveShadow />
        {/* 台面中央的暗色凹盘 + 呼吸光池 */}
        <mesh position={[0, -0.368, 0]} material={MAT.gunmetal}>
          <cylinderGeometry args={[0.64, 0.64, 0.014, 64]} />
        </mesh>
        <RingBolts radius={0.815} y={-0.375} count={4} phase={0} scale={0.68} />
        {/* 四个悬浮发射极 */}
        {podAngles.map((angle) => (
          <group key={angle} position={[Math.cos(angle) * 0.775, -0.375, Math.sin(angle) * 0.775]} rotation={[0, Math.PI / 2 - angle, 0]}>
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
      </Layer>
      <Layer height={0.74}>
        <Reactor active={active} step={step} />
      </Layer>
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
      {/* 奶白色芯片封装体 */}
      <mesh geometry={MODEL_BASE} position={[0, -0.463, 0]} rotation={[-Math.PI / 2, 0, 0]} material={CREAM} castShadow receiveShadow />
      {/* 镀金 PGA 针脚阵列 */}
      <Instanced geometry={MODEL_PIN} material={pinsMaterial} items={MODEL_PINS} />
      <Layer height={0.3}>
        {/* 插座框 */}
        <mesh geometry={MODEL_SOCKET} position={[0, -0.384, 0]} material={MAT.shellCool} castShadow receiveShadow />
        <BoltSet items={MODEL_SOCKET_BOLTS} material={MAT.chrome} />
        {/* 基板内芯：深紫阻焊 + 金走线 */}
        <mesh geometry={MODEL_SUBSTRATE} position={[0, -0.41, 0]} rotation={[-Math.PI / 2, 0, 0]} material={MAT.silver} />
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
      </Layer>
      <Layer height={0.62}>
        {/* 均热顶盖（IHS） */}
        <mesh geometry={MODEL_IHS} position={[0, -0.333, 0]} rotation={[-Math.PI / 2, 0, 0]} material={MAT.brushed} castShadow receiveShadow />
        <mesh geometry={MODEL_LIP} position={[0, -0.257, 0]} rotation={[-Math.PI / 2, 0, 0]} material={MAT.chrome} castShadow />
        <Decal texture={ihsText} w={0.42} h={0.131} position={[0, -0.2395, 0.01]} />
        <ComputeDie />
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
      </Layer>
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
const CTX_CLAMP_SIDE = plateGeometry(0.2, 1.0, 0.07, 0.03, 0.012);
const CTX_CLAMP_REAR = plateGeometry(1.5, 0.2, 0.07, 0.03, 0.012);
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
          ["#12a6d8", 0.52],
          ["#22b8e6", 0.46],
          ["#3fc8ee", 0.4],
          ["#66d6f3", 0.34],
          ["#92e2f7", 0.28],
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

  const { demo, context, separated } = useMotion();
  const lastVisible = context?.visible.at(-1)?.number;
  useFrame((_, dt) => {
    sheets.current.forEach((group, index) => {
      if (!group) return;
      const compressed = demo && demo.stage >= 1;
      const eject = demo ? demo.stage === 2 && index === 4 : context?.hidden.some((record) => (record - 1) % 5 === index);
      const focus = demo ? demo.stage === 0 && index === 4 : lastVisible !== undefined && (lastVisible - 1) % 5 === index;
      const level = compressed ? -0.31 + index * 0.079 : CTX_SHEET_LEVELS[index];
      const depth = eject ? 0.78 : focus ? 0.29 : (index - 2) * 0.05;
      group.position.y = THREE.MathUtils.damp(group.position.y, level + (separated ? index * 0.155 : 0), 6, dt);
      group.position.z = THREE.MathUtils.damp(group.position.z, depth, 6, dt);
    });
  });

  const postGeometry = useMemo(() => new THREE.CylinderGeometry(0.03, 0.03, 0.8, 20), []);
  const collarGeometry = useMemo(
    () =>
      turnedGeometry(
        [
          [0, 0],
          [0.055, 0],
          [0.055, 0.034],
          [0.042, 0.044],
          [0, 0.044],
        ],
        28,
      ),
    [],
  );
  const collarItems: InstanceItem[] = CTX_POSTS.map(([x, , z]) => ({ p: [x, -0.422, z] }));
  const postItems: InstanceItem[] = CTX_POSTS.map(([x, , z]) => ({ p: [x, -0.022, z] }));

  return (
    <group>
      <mesh geometry={CTX_BASE} position={[0, -0.461, 0]} rotation={[-Math.PI / 2, 0, 0]} material={CREAM} castShadow receiveShadow />
      <mesh geometry={CTX_DECK} position={[0, -0.416, 0]} rotation={[-Math.PI / 2, 0, 0]} material={MAT.gunmetal} />
      {/* 导柱与法兰 */}
      <Instanced geometry={postGeometry} material={MAT.chrome} items={postItems} />
      <Instanced geometry={collarGeometry} material={MAT.gunmetal} items={collarItems} />
      <Layer height={0.78}>
        {/* 顶部分体压条：两侧 + 后侧，前侧敞开露出玻璃叠层 */}
        <mesh
          geometry={CTX_CLAMP_SIDE}
          position={[-0.645, 0.403, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          material={CREAM}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={CTX_CLAMP_SIDE}
          position={[0.645, 0.403, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          material={CREAM}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={CTX_CLAMP_REAR}
          position={[0, 0.403, -0.42]}
          rotation={[-Math.PI / 2, 0, 0]}
          material={CREAM}
          castShadow
          receiveShadow
        />
        <BoltSet items={frameBolts} material={MAT.chrome} />
      </Layer>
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
          <mesh position={[0, 0.002, 0.317]}>
            <boxGeometry args={[1.02, 0.013, 0.012]} />
            <meshBasicMaterial color="#54defa" />
          </mesh>
          {[0, 1, 2].map((j) => (
            <mesh key={j} position={[-0.26, 0.019, 0.08 * j - 0.11]} material={acc.anodized}>
              <boxGeometry args={[0.18 + j * 0.084, 0.006, 0.025]} />
            </mesh>
          ))}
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
/* Session：事件纸带打印机                                            */
/* ------------------------------------------------------------------ */

const SESSION_BASE = plateGeometry(1.4, 1.12, 0.05, 0.06, 0.014);
const SESSION_DECK = plateGeometry(1.22, 0.94, 0.014, 0.04, 0.006);
function SessionBody({ accent }: { accent: string }) {
  const acc = useMemo(() => accentMaterials(accent), [accent]);
const PRINTER_MATERIALS = {
  Shell: CREAM,
  Trim: MAT.gunmetal,
  Red: new THREE.MeshPhysicalMaterial({ color: "#e0283a", roughness: 0.3, clearcoat: 0.5 }),
};

  return (
    <group>
      <mesh geometry={SESSION_BASE} position={[0, -0.461, 0]} rotation={[-Math.PI / 2, 0, 0]} material={CREAM} castShadow receiveShadow />
      <mesh geometry={SESSION_DECK} position={[0, -0.416, 0]} rotation={[-Math.PI / 2, 0, 0]} material={MAT.gunmetal} />
      <Layer height={0.24}>
        <Model url="/models/printer.glb" materials={PRINTER_MATERIALS} />
      </Layer>
      {/* 卡口导轨 */}
      {[-0.33, 0.33].map((x) => (
        <mesh key={x} position={[x, -0.396, 0.02]} rotation={[Math.PI / 2, 0, 0]} material={MAT.chrome}>
          <cylinderGeometry args={[0.013, 0.013, 0.84, 14]} />
        </mesh>
      ))}
      <Layer height={0.63}>
        <Printer />
      </Layer>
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
  const { demo, running, activity } = useMotion();
  const machining = demo ? demo.stage === 1 : running && activity?.kind === "tool";
  useFrame((_, dt) => {
    if (!bigGear.current || !smallGear.current) return;
    bigGear.current.rotation.y += dt * (machining ? 3.2 : 0.09);
    smallGear.current.rotation.y = (-bigGear.current.rotation.y * 18) / 11 + 0.3;
  });

  return (
    <group>
      <mesh geometry={TOOLS_BASE} position={[0, -0.461, 0]} rotation={[-Math.PI / 2, 0, 0]} material={CREAM} castShadow receiveShadow />
      <mesh geometry={TOOLS_MAT} position={[0, -0.408, -0.05]} rotation={[-Math.PI / 2, 0, 0]} material={MAT.pcb} receiveShadow />
      <mesh
        geometry={TOOLS_FRAME}
        position={[0, -0.383, -0.05]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={MAT.brushed}
        castShadow
        receiveShadow
      />

      {/* 扳手 */}
      <group position={[-0.32, -0.366, 0.16]} rotation={[0, 0.55, 0]}>
        <mesh geometry={TOOLS_WRENCH} rotation={[-Math.PI / 2, 0, 0]} scale={1.35} material={MAT.brushed} castShadow />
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

      <Layer height={0.31}>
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
      </Layer>
      {/* 六角螺母 */}
      <mesh geometry={TOOLS_NUT} position={[0.58, TOOLS_M + 0.026, 0.02]} rotation={[-Math.PI / 2, 0.4, 0]} material={MAT.brass} castShadow />
      <mesh
        geometry={TOOLS_NUT_SMALL}
        position={[0.5, TOOLS_M + 0.022, 0.15]}
        rotation={[-Math.PI / 2, 0.1, 0]}
        material={MAT.silver}
        castShadow
      />

      <Layer height={0.64}>
        <ToolArm />
      </Layer>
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
const VAULT_VENT = grilleGeometry(0.48, 0.25, 7, 0.013, 0.026, 0.004);
const VAULT_VENT_RECESS = plateGeometry(0.486, 0.256, 0.007, 0.03, 0.004);
const VAULT_DIAL_SURROUND = turnedGeometry([
  [0.244, -0.01], [0.284, -0.01], [0.289, 0.005],
  [0.283, 0.02], [0.253, 0.02], [0.244, 0.008], [0.244, -0.01],
], 64);
const VAULT_CAP = plateGeometry(0.72, 0.56, 0.02, 0.05, 0.008);
const PERM_WHEEL = gearGeometry(0.24, 40, 0.016, 0.045, 0, 0.004);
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
    p: [-0.14 + Math.cos(a) * 0.3, 0.1 + Math.sin(a) * 0.3, 0.418],
    r: [0, 0, a - Math.PI / 2] as Euler3,
  };
});

const PERM_DIAL_TICKS: InstanceItem[] = Array.from({ length: 20 }, (_, i) => {
  const a = (i / 20) * Math.PI * 2;
  return {
    p: [Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0.075],
    r: [0, 0, a - Math.PI / 2] as Euler3,
    s: i % 5 === 0 ? ([1.2, 1.35, 1] as Vec3) : 1,
  };
});

function PermissionBody({ accent }: { accent: string }) {
  const acc = useMemo(() => accentMaterials(accent), [accent]);
  const dial = useRef<THREE.Group>(null);
  const handle = useRef<THREE.Group>(null);
  const beaconLens = useMemo(
    () => new THREE.MeshPhysicalMaterial({
      color: "#ffb43c",
      roughness: 0.17,
      clearcoat: 0.75,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    }),
    [],
  );
  const beaconMat = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffb43c").multiplyScalar(2) }), []);
  const { demo, permission } = useMotion();
  const door = useRef<THREE.Group>(null);
  const open = demo ? demo.stage === 1 : permission?.state === "allowed";
  const denied = demo ? demo.stage === 2 : permission?.state === "denied";
  useFrame(({ clock }, dt) => {
    if (!dial.current || !handle.current || !door.current) return;
    const t = clock.elapsedTime;
    dial.current.rotation.z = THREE.MathUtils.damp(dial.current.rotation.z, open ? 2.4 : denied ? -0.5 : 0, 7, dt);
    handle.current.rotation.z = THREE.MathUtils.damp(handle.current.rotation.z, open ? 1.24 : 0, 8, dt);
    door.current.rotation.y = THREE.MathUtils.damp(door.current.rotation.y, open && handle.current.rotation.z > 0.92 ? -1.08 : 0, 6, dt);
    const stateColor = open ? "#21ec99" : denied ? "#ff243c" : "#ffb43c";
    beaconMat.color.set(stateColor).multiplyScalar(1.6 + 0.48 * Math.sin(t * 5));
    beaconLens.color.set(stateColor);
  });

  return (
    <group>
      <mesh geometry={PERM_PLINTH} position={[0, -0.4565, 0]} rotation={[-Math.PI / 2, 0, 0]} material={MAT.gunmetal} castShadow receiveShadow />
      <mesh geometry={PERM_DECK} position={[0, -0.393, 0]} rotation={[-Math.PI / 2, 0, 0]} material={MAT.brushed} castShadow receiveShadow />
      {/* 奶白色舱体 */}
      <mesh geometry={VAULT_BODY} position={[0, 0.077, -0.07]} material={CREAM} castShadow receiveShadow />
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 0.531, 0.142, -0.19]} rotation={[0, side * Math.PI / 2, 0]}>
          <mesh geometry={VAULT_VENT_RECESS} material={MAT.recess} />
          <mesh geometry={VAULT_VENT} material={MAT.silver} position={[0, 0, 0.012]} castShadow />
        </group>
      ))}
      <Layer height={0.43}>
        <mesh geometry={VAULT_CAP} position={[-0.06, 0.545, -0.07]} rotation={[-Math.PI / 2, 0, 0]} material={MAT.ceramic} castShadow />
        <BoltSet
          items={[
            { p: [-0.34, 0.563, -0.26], s: 0.55 },
            { p: [0.28, 0.563, -0.26], s: 0.55 },
            { p: [-0.34, 0.563, 0.08], s: 0.55 },
            { p: [0.28, 0.563, 0.08], s: 0.55 },
          ]}
          material={MAT.chrome}
        />
      </Layer>
      {/* 门缝暗槽 + 不锈钢门板 */}
      <mesh geometry={VAULT_SEAM} position={[0, 0.077, 0.322]} material={MAT.recess} />
      <mesh position={[0, 0.077, 0.347]} material={MAT.blackMetal}>
        <boxGeometry args={[0.82, 0.74, 0.012]} />
      </mesh>
      <mesh position={[0, 0.077, 0.355]} material={beaconMat}>
        <boxGeometry args={[0.48, 0.035, 0.012]} />
      </mesh>
      <Layer height={0.14} front={0.32}>
        <group position={[-0.515, 0, 0.36]} ref={door}>
          <group position={[0.515, 0, -0.36]}>
            <mesh geometry={VAULT_DOOR} position={[0, 0.077, 0.372]} material={MAT.ceramic} castShadow receiveShadow />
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
              <mesh geometry={VAULT_DIAL_SURROUND} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.012]} material={MAT.brushed} castShadow />
              <group ref={dial}>
                <mesh geometry={PERM_WHEEL} position={[0, 0, 0.03]} material={MAT.gunmetal} castShadow />
                <mesh position={[0, 0, 0.05]} rotation={[Math.PI / 2, 0, 0]} material={MAT.brass} castShadow>
                  <cylinderGeometry args={[0.15, 0.15, 0.04, 36]} />
                </mesh>
                <Instanced geometry={PERM_BOLT_GEO} material={MAT.blackMetal} items={PERM_DIAL_TICKS} castShadow={false} />
                <mesh position={[0, 0.098, 0.076]} material={acc.painted}>
                  <boxGeometry args={[0.018, 0.05, 0.006]} />
                </mesh>
                <mesh position={[0, 0, 0.085]} rotation={[Math.PI / 2, 0, 0]} material={MAT.chrome}>
                  <cylinderGeometry args={[0.03, 0.034, 0.03, 20]} />
                </mesh>
              </group>
            </group>

            {/* 三辐把手 */}
            <group position={[0.33, 0.06, 0.417]}>
              <group ref={handle}>
                <mesh position={[0, 0, 0.028]} rotation={[Math.PI / 2, 0, 0]} material={MAT.chrome} castShadow>
                  <cylinderGeometry args={[0.07, 0.075, 0.05, 28]} />
                </mesh>
                <mesh position={[0, 0, 0.03]} material={MAT.chrome}>
                  <torusGeometry args={[0.18, 0.02, 10, 40]} />
                </mesh>
                {[0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map((angle) => (
                  <group key={angle} rotation={[0, 0, angle + 0.5]}>
                    <mesh geometry={PERM_SPOKE} position={[0.105, 0, 0.03]} material={MAT.silver} castShadow />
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
          </group>
        </group>
      </Layer>
      {/* 许可状态灯：橙色警示灯 */}
      <group position={[0.36, 0.527, 0.06]}>
        <mesh position={[0, 0.018, 0]} material={MAT.gunmetal}>
          <cylinderGeometry args={[0.095, 0.104, 0.036, 28]} />
        </mesh>
        <mesh position={[0, 0.036, 0]} material={MAT.chrome}>
          <torusGeometry args={[0.088, 0.008, 8, 32]} />
        </mesh>
        <mesh position={[0, 0.072, 0]} material={beaconMat}>
          <cylinderGeometry args={[0.046, 0.047, 0.084, 18]} />
        </mesh>
        <mesh position={[0, 0.071, 0]} scale={[1, 1.48, 1]} material={beaconLens}>
          <capsuleGeometry args={[0.074, 0.026, 6, 24]} />
        </mesh>
        {[0.033, 0.11, 0.14].map((y) => (
          <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} material={MAT.brass}>
            <torusGeometry args={[y === 0.14 ? 0.064 : 0.078, 0.005, 8, 40]} />
          </mesh>
        ))}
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

const ORBIT_ACCENTS = ["#19b8e6", "#f0b429", "#7a5cf0", "#19c98a", "#e0509a", "#f07a4b"];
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
    [0.115, 0],
    [0.136, 0.018],
    [0.136, 0.322],
    [0.115, 0.34],
    [0, 0.34],
  ],
  32,
);
const ORCH_CAP_BOTTOM = turnedGeometry(
  [
    [0, 0],
    [0.115, 0],
    [0.145, 0.012],
    [0.145, 0.03],
    [0, 0.03],
  ],
  32,
);
const ORCH_D = -0.348; // 台面上表面
const ORCH_ATOM_ANGLES = Array.from({ length: 6 }, (_, i) => (i * Math.PI) / 3);

function OrchestrationBody({ accent }: { accent: string }) {
  const acc = useMemo(() => accentMaterials(accent), [accent]);
  const rotor = useRef<THREE.Group>(null);
  const sats = useRef<Array<THREE.Group | null>>([]);
  const hubLed = useRef<THREE.Mesh>(null);
  const hubBand = useRef<THREE.Mesh>(null);

  const { demo, phase } = useMotion();
  const activeNode = demo?.stage ?? (phase === "inspect" ? 0 : phase === "execute" ? 1 : phase === "verify" ? 2 : undefined);
  const gathered = demo ? demo.stage === 2 : phase === "summary";
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    if (rotor.current) rotor.current.rotation.y = THREE.MathUtils.damp(rotor.current.rotation.y, ((activeNode ?? 0) * Math.PI) / 3, 4, dt);
    sats.current.forEach((group, index) => {
      if (!group) return;
      const engaged = gathered || index === activeNode;
      group.position.y = THREE.MathUtils.damp(group.position.y, engaged ? 0.124 : 0, 5, dt);
    });
    if (hubLed.current) hubLed.current.scale.setScalar(1 + Math.sin(t * 2.4) * 0.18);
  });

  const supportPosts = ORCH_ATOM_ANGLES.map((a) => ({
    p: [Math.cos(a) * 0.56, -0.02, Math.sin(a) * 0.56] as Vec3,
  }));

  return (
    <group>
      <mesh geometry={ORCH_BASE} position={[0, -0.5, 0]} material={MAT.gunmetal} castShadow receiveShadow />
      <TickRing radius={0.86} y={-0.418} count={36} length={0.045} width={0.011} material={MAT.silver} longEvery={9} />
      <mesh geometry={ORCH_DECK} position={[0, -0.4, 0]} material={MAT.brushed} castShadow receiveShadow />
      <RingBolts radius={0.7} y={ORCH_D} count={6} phase={Math.PI / 6} scale={0.7} />
      <Layer height={0.81}>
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
      </Layer>
      {/* 固定导轨环 + 支柱 */}
      {[-0.16, 0.14].map((y) => (
        <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} material={MAT.chrome} castShadow>
          <torusGeometry args={[0.56, 0.016, 10, 80]} />
        </mesh>
      ))}
      <Instanced geometry={new THREE.CylinderGeometry(0.013, 0.013, 0.3, 12)} material={MAT.silver} items={supportPosts} />
      <Instanced
        geometry={new THREE.CylinderGeometry(0.013, 0.013, 0.3, 12)}
        material={MAT.silver}
        items={ORCH_ATOM_ANGLES.map((a) => ({ p: [Math.cos(a + Math.PI / 6) * 0.56, -0.02, Math.sin(a + Math.PI / 6) * 0.56] as Vec3 }))}
      />
      <Layer height={0.48}>
        {/* 旋转卫星核心组 */}
        <group ref={rotor}>
          {ORCH_ATOM_ANGLES.map((angle, index) => {
            const m = ORBIT_MATS[index];

            return (
              <group key={angle} rotation={[0, -angle, 0]}>
                <mesh position={[0.39, -0.066, 0]}>
                  <boxGeometry args={[0.286, 0.015, 0.024]} />
                  <meshBasicMaterial color={gathered || index === activeNode ? "#ffb948" : "#613b21"} />
                </mesh>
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
                  position={[0.56, 0, 0]}
                >
                  <mesh geometry={ORCH_CANISTER} position={[0, -0.155, 0]} material={m.anodized} castShadow />
                  <mesh geometry={ORCH_CAP_BOTTOM} position={[0, -0.185, 0]} material={MAT.silver} castShadow />
                  <mesh position={[0, 0.2, 0]} material={MAT.silver} castShadow>
                    <cylinderGeometry args={[0.143, 0.143, 0.03, 32]} />
                  </mesh>
                  <mesh position={[0, 0.232, 0]} material={MAT.chrome}>
                    <cylinderGeometry args={[0.055, 0.066, 0.034, 24]} />
                  </mesh>
                  <mesh position={[0, 0.0, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.lamp}>
                    <torusGeometry args={[0.139, 0.012, 10, 40]} />
                  </mesh>
                  <mesh position={[0, 0.258, 0]} material={m.lamp}>
                    <sphereGeometry args={[0.024, 12, 10]} />
                  </mesh>
                  <mesh position={[0, 0.2, 0.14]} material={MAT.brass}>
                    <boxGeometry args={[0.06, 0.05, 0.02]} />
                  </mesh>
                </group>
              </group>
            );
          })}
        </group>
      </Layer>
      <NameTag code="O-07" title="Orchestration" accent={accent} w={0.44} position={[0, ORCH_D + 0.012, 0.665]} />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Host：微型终端控制台                                                 */
/* ------------------------------------------------------------------ */

const HOST_BASE = plateGeometry(1.64, 1.28, 0.06, 0.079, 0.016);
const HOST_DECK = plateGeometry(1.51, 0.45, 0.061, 0.05, 0.009);
const HOST_KEYBOARD_INSET = plateGeometry(1.33, 0.344, 0.015, 0.029, 0.004);
const HOST_KEY = plateGeometry(0.087, 0.066, 0.031, 0.013, 0.007);
const HOST_SPACE = plateGeometry(0.41, 0.065, 0.029, 0.012, 0.007);
const HOST_FRAME = plateGeometry(1.17, 0.713, 0.047, 0.059, 0.009, [
  { w: 1.025, h: 0.566, r: 0.049 },
]);
const HOST_PIVOT_Y = -0.39;
const HOST_SCREEN_Y = 1.02 * 0.56;
const HOST_SCREEN_Z = 0.151;
const HOST_KEY_Y = -0.311;
const HOST_KEY_ITEMS: InstanceItem[] = (() => {
  const items: InstanceItem[] = [];
  const rows = [0.272, 0.349, 0.426];
  for (let r = 0; r < rows.length; r += 1) {
    for (let c = 0; c < 12; c += 1) {
      if (r === 0 && c === 0) continue;
      items.push({
        p: [-0.542 + c * 0.098, HOST_KEY_Y, rows[r]],
        r: [-Math.PI / 2, 0, 0],
      });
    }
  }
  return items;
})();

const HOST_DECK_TOP = -0.317;
const HOST_SHELL_MATERIALS = { Shell: CREAM, Trim: MAT.gunmetal };

function HostBody({ accent }: { accent: string }) {
  const acc = useMemo(() => accentMaterials(accent), [accent]);
  const term = useReadout(false);
  const cursor = useRef<THREE.Mesh>(null);
  const screenLight = useRef<THREE.PointLight>(null);
  const overlay = useMemo(() => glassMaterial("#ffffff", 0.07), []);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (cursor.current) cursor.current.visible = Math.sin(t * 4.2) > -0.25;
    if (screenLight.current) screenLight.current.intensity = 0.42 + Math.sin(t * 7.3) * 0.04 + Math.sin(t * 1.3) * 0.05;
  });

  return (
    <group>
      <mesh geometry={HOST_BASE} position={[0, -0.454, -0.032]} rotation={[-Math.PI / 2, 0, 0]} material={CREAM} castShadow receiveShadow />
      <mesh geometry={HOST_DECK} position={[0, -0.362, 0.361]} rotation={[-Math.PI / 2, 0, 0]} material={CREAM} castShadow receiveShadow />
      <mesh geometry={HOST_KEYBOARD_INSET} position={[0, -0.323, 0.38]} rotation={[-Math.PI / 2, 0, 0]} material={MAT.gunmetal} />
      <Layer height={0.26}>
        <group position={[0, HOST_PIVOT_Y, 0]} rotation={[-0.1, 0, 0]}>
          <group position={[0, -HOST_PIVOT_Y, 0]}>
            <Model url="/models/host.glb" materials={HOST_SHELL_MATERIALS} />
          </group>
          <mesh geometry={HOST_FRAME} position={[0, HOST_SCREEN_Y, HOST_SCREEN_Z + 0.031]} material={MAT.gunmetal} castShadow receiveShadow />
          <BoltSet
            items={[
              { p: [-0.559, 0.264, 0.207], r: FACE_ROT.front, s: 0.43 },
              { p: [0.559, 0.264, 0.207], r: FACE_ROT.front, s: 0.43 },
              { p: [-0.559, 0.876, 0.207], r: FACE_ROT.front, s: 0.43 },
              { p: [0.559, 0.876, 0.207], r: FACE_ROT.front, s: 0.43 },
            ]}
          />
          {/* Keep the display registered with its bezel during disassembly. */}
          <group position={[0, HOST_SCREEN_Y, HOST_SCREEN_Z]}>
            {term ? (
              <mesh>
                <planeGeometry args={[1.04, 0.588]} />
                <meshBasicMaterial map={term} />
              </mesh>
            ) : null}
            <mesh position={[0, 0, 0.003]} material={overlay} renderOrder={5}>
              <planeGeometry args={[1.04, 0.588]} />
            </mesh>
            <mesh ref={cursor} position={[-0.445, -0.255, 0.002]} material={acc.lamp}>
              <planeGeometry args={[0.02, 0.026]} />
            </mesh>
            <pointLight ref={screenLight} position={[0, -0.04, 0.26]} color="#8fc7ff" intensity={0.42} distance={1.3} />
          </group>
        </group>
      </Layer>
      <Instanced geometry={HOST_KEY} material={MAT.keycap} items={HOST_KEY_ITEMS} />
      <Instanced
        geometry={HOST_KEY}
        material={acc.painted}
        items={[
          { p: [-0.542, HOST_KEY_Y, 0.272], r: [-Math.PI / 2, 0, 0] },
          { p: [-0.542, HOST_KEY_Y, 0.506], r: [-Math.PI / 2, 0, 0] },
          { p: [0.538, HOST_KEY_Y, 0.506], r: [-Math.PI / 2, 0, 0] },
        ]}
      />
      <mesh geometry={HOST_SPACE} position={[0, HOST_KEY_Y, 0.506]} rotation={[-Math.PI / 2, 0, 0]} material={MAT.keycap} castShadow />
      {/* 黄铜旋钮 */}
      <group position={[0.66, HOST_DECK_TOP, 0.56]}>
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
      {/* 线缆 */}
      <Cable
        points={[
          [0.5, -0.3, -0.6],
          [0.62, -0.34, -0.7],
          [0.72, -0.41, -0.68],
          [0.8, -0.47, -0.6],
        ]}
        radius={0.028}
      />
      <mesh position={[0.5, -0.3, -0.6]} rotation={[Math.PI / 2, 0, 0.4]} material={MAT.brass}>
        <cylinderGeometry args={[0.038, 0.038, 0.06, 16]} />
      </mesh>
      {/* 前面板状态灯 */}
      <Led position={[0.46, -0.35, 0.627]} rotation={FACE_ROT.front} color="#5ee6a8" radius={0.018} />
      <Led position={[0.52, -0.35, 0.627]} rotation={FACE_ROT.front} color={accent} radius={0.018} />
      <NameTag code="H-08" title="Host" accent={accent} w={0.34} position={[0, -0.414, 0.599]} />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* 分发                                                                */
/* ------------------------------------------------------------------ */

export function ModuleBody({ id, accent, active, step }: { id: ModuleId; accent: string; active: boolean; step: number }) {
  if (id === "loop") return <LoopBody active={active} step={step} />;
  if (id === "model") return <ModelBody accent={accent} />;
  if (id === "context") return <ContextBody accent={accent} />;
  if (id === "session") return <SessionBody accent={accent} />;
  if (id === "tools") return <ToolsBody accent={accent} />;
  if (id === "permission") return <PermissionBody accent={accent} />;
  if (id === "orchestration") return <OrchestrationBody accent={accent} />;
  return <HostBody accent={accent} />;
}
