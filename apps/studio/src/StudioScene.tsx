import { Environment, Lightformer, OrbitControls, Text } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  Bloom,
  EffectComposer,
  N8AO,
  ToneMapping,
} from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import {
  useEffect,
  useMemo,
  useRef,
  type RefObject,
  type CSSProperties,
} from "react";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import {
  MODULES,
  PIPE_LINKS,
  type ModuleId,
  type StudioModule,
} from "./modules.ts";
import { transfersFor, type Motion } from "./mechanisms.ts";
import { MotionContext } from "./scene/Motion.tsx";
import { ExtensionDocks, type DockControls } from "./scene/ExtensionDocks.tsx";
import { ModuleBody } from "./scene/bodies.tsx";
import { MAT, glowTexture, lampMaterial } from "./scene/materials.ts";
import { plateGeometry } from "./scene/parts.tsx";
import { HUB_R, PLATFORM_TOP, Platform, RIM, WELL_R } from "./scene/Platform.tsx";

type SceneProps = {
  visible: ModuleId[];
  selected: ModuleId | null;
  hovered: ModuleId | null;
  motion: Motion;
  extensions: DockControls;
  labels: boolean;
  reset: number;
  onHover: (id: ModuleId | null) => void;
  onSelect: (id: ModuleId | null) => void;
};

const SCENE_SCALE = 1.42;
const FOV = 32;
const HOME_DIR = new THREE.Vector3(7.6, 8.4, 7.6).normalize();
const HOME_DISTANCE = 26;
const FLOOR_Y = -1.08;
const SEAT_Y = -0.54;
const FRONT = new THREE.Vector3(1, 0, 1).normalize();
const CODES: Record<ModuleId, string> = {
  host: "01",
  context: "02",
  model: "03",
  permission: "04",
  tools: "05",
  session: "06",
  orchestration: "07",
  loop: "∞",
};

const wellRadius = (id: ModuleId) => (id === "loop" ? HUB_R : WELL_R) + RIM;

/** 系统开启“减少动态效果”时，3D 里只保留静态高亮，不做循环/位移动画。 */
const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Studio cyclorama: bright behind the subject, falling off upward. */
function Backdrop() {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          low: { value: new THREE.Color("#d3d8e3") },
          high: { value: new THREE.Color("#e6e8f1") },
        },
        vertexShader: /* glsl */ `
          varying float vY;
          void main() {
            vY = (modelMatrix * vec4(position, 1.0)).y;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          varying float vY;
          uniform vec3 low;
          uniform vec3 high;
          void main() {
            float t = smoothstep(-2.0, 34.0, vY);
            gl_FragColor = vec4(mix(low, high, t), 1.0);
            #include <colorspace_fragment>
          }
        `,
      }),
    [],
  );
  useEffect(() => () => material.dispose(), [material]);
  return (
    <mesh material={material} renderOrder={-1}>
      <sphereGeometry args={[95, 32, 16]} />
    </mesh>
  );
}

/** Soft pool of light on the cyclorama floor. */
function floorTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  const gradient = ctx.createRadialGradient(256, 256, 0, 256, 256, 256);
  gradient.addColorStop(0, "#f5f4f8");
  gradient.addColorStop(0.35, "#e7e9f1");
  gradient.addColorStop(0.72, "#d3d8e3");
  gradient.addColorStop(1, "#d3d8e3");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 512, 512);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Bake a studio reflection map on the GPU once. No external texture is needed. */
function StudioReflections() {
  return (
    <Environment frames={1} resolution={128} environmentIntensity={0.88}>
      <color attach="background" args={["#777f8e"]} />
      <Lightformer position={[-5, 7, 5]} scale={[7, 4]} intensity={3.4} color="#fff9f0" />
      <Lightformer position={[5, 5, -6]} scale={[3, 9]} intensity={2.6} color="#c5dbff" />
      <Lightformer position={[6, 2, 5]} scale={[2, 6]} intensity={0.9} />
      <Lightformer position={[0, -5, 0]} scale={[16, 12]} intensity={0.48} color="#ccd4df" />
    </Environment>
  );
}

export function StudioScene(props: SceneProps) {
  const visibleModules = MODULES.filter((module) =>
    props.visible.includes(module.id),
  );

  const layer = useRef<HTMLDivElement>(null);
  const floorGradient = useMemo(() => floorTexture(), []);
  useEffect(() => () => floorGradient.dispose(), [floorGradient]);
  const { events, running, separated, demo } = props.motion;
  const transfers = transfersFor(props.motion);
  const isActive = (id: ModuleId) =>
    id === "loop" ? running : !!transfers[id] || demo?.id === id;
  return (
    <>
      <Canvas
        shadows
        dpr={[1, 1.5]}
        camera={{
          position: HOME_DIR.clone().multiplyScalar(HOME_DISTANCE).toArray(),
          fov: FOV,
          near: 0.5,
          far: 140,
        }}
        gl={{
          antialias: true,
          toneMapping: THREE.NoToneMapping,
          powerPreference: "high-performance",
        }}
        onCreated={({ gl }) => {
          gl.transmissionResolutionScale = 0.5;
        }}
        onPointerMissed={() => props.onSelect(null)}
        style={{ width: "100%", height: "100%" }}
      >
        <Backdrop />
        <ambientLight intensity={0.07} />
        <hemisphereLight args={["#ffffff", "#aeb7c2", 0.18]} />
        <directionalLight
          castShadow
          position={[-6, 13.5, 6.5]}
          intensity={1.9}
          color="#fff8ee"
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
          shadow-bias={-0.00025}
          shadow-normalBias={0.015}
          shadow-radius={2}
          shadow-camera-near={1}
          shadow-camera-far={60}
          shadow-camera-left={-12}
          shadow-camera-right={12}
          shadow-camera-top={12}
          shadow-camera-bottom={-12}
        />
        <directionalLight position={[6, 5, -4]} intensity={0.55} color="#dfe9ff" />
        <StudioReflections />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, FLOOR_Y * SCENE_SCALE, 0]}>
          <planeGeometry args={[100, 100]} />
          <meshBasicMaterial map={floorGradient} toneMapped={false} />
        </mesh>
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, FLOOR_Y * SCENE_SCALE + 0.001, 0]}
          receiveShadow
        >
          <planeGeometry args={[100, 100]} />
          <shadowMaterial opacity={0.32} />
        </mesh>
        <group scale={SCENE_SCALE}>
          <Platform />
          <ExtensionDocks dock={props.extensions} running={running}
            reading={running && props.motion.activity?.kind === "context" && !!props.motion.activity.input.skill}
            checking={running && props.motion.activity?.kind === "tool" && props.motion.activity.call.name === "check_add"} />
          {PIPE_LINKS.filter(
            ([from, to]) =>
              props.visible.includes(from) && props.visible.includes(to),
          ).map(([from, to]) => (
            <Pipe
              key={`${from}-${to}`}
              from={from}
              to={to}
              direction={transfers[from] ?? 0}
              step={events.length}
            />
          ))}
          {visibleModules.map((module) => (
            <MotionContext.Provider
              key={module.id}
              value={{
                ...props.motion,
                separated: separated && props.selected === module.id,
                demo: demo?.id === module.id ? demo : null,
              }}
            >
              <HarnessModule
                module={module}
                hovered={props.hovered === module.id}
                selected={props.selected === module.id}
                active={isActive(module.id)}
                step={events.length}
                onHover={props.onHover}
                onSelect={props.onSelect}
              />
            </MotionContext.Provider>
          ))}
        </group>
        <EffectComposer multisampling={4}>
          <N8AO
            aoRadius={0.58}
            distanceFalloff={0.9}
            intensity={1.28}
            quality="medium"
            halfRes
          />
          <Bloom
            mipmapBlur
            luminanceThreshold={0.92}
            luminanceSmoothing={0.22}
            intensity={0.38}
            radius={0.55}
          />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
        <CameraRig
          separated={separated}
          selected={props.selected}
          reset={props.reset}
        />
        <OrbitControls
          makeDefault
          enableDamping
          dampingFactor={0.08}
          enablePan
          minDistance={5}
          maxDistance={110}
          minPolarAngle={0.25}
          maxPolarAngle={1.3}
        />
        <LabelLayout layer={layer} />
      </Canvas>
      <div className="label-layer" ref={layer}>
        {props.labels &&
          visibleModules.map((module) => {
            const { id, title, accent } = module;
            if (props.selected && props.selected !== id) return null;
            const active = isActive(id);
            return (
              <button
                key={id}
                type="button"
                className={`module-label${props.selected === id || active ? " active" : ""}${props.hovered === id ? " hover" : ""}`}
                data-module={id}
                data-active={active}
                style={{ "--accent": accent } as CSSProperties}
                onClick={() =>
                  props.onSelect(props.selected === id ? null : id)
                }
                onPointerEnter={() => props.onHover(id)}
                onPointerLeave={() => props.onHover(null)}
              >
                {title}
              </button>
            );
          })}
      </div>
    </>
  );
}

function pipeEnds(from: ModuleId, to: ModuleId) {
  const start = MODULES.find((module) => module.id === from);
  const end = MODULES.find((module) => module.id === to);
  if (!start || !end) return null;
  const a = new THREE.Vector3(...start.position);
  const b = new THREE.Vector3(...end.position);
  const dir = b.clone().sub(a).setY(0).normalize();
  const p0 = a.clone().add(dir.clone().multiplyScalar(wellRadius(from) + 0.1));
  const p1 = b.clone().sub(dir.clone().multiplyScalar(wellRadius(to) + 0.12));
  const y = PLATFORM_TOP + 0.085;
  p0.y = y;
  p1.y = y;
  const mid = p0.clone().lerp(p1, 0.5);
  mid.y = y + 0.07;
  return { p0, mid, p1, dir };
}

function Pipe({
  from,
  to,
  direction,
  step,
}: {
  from: ModuleId;
  to: ModuleId;
  direction: number;
  step: number;
}) {
  const accent =
    MODULES.find((module) => module.id === from)?.accent ?? "#2f7fe0";
  const lamp = useMemo(() => lampMaterial(accent, 1.6, 0.28), [accent]);
  const { conduit, core, curve, collars, ends } = useMemo(() => {
    const ends = pipeEnds(from, to);
    if (!ends)
      return { conduit: null, core: null, curve: null, collars: [], ends: null };
    const curve = new THREE.QuadraticBezierCurve3(ends.p0, ends.mid, ends.p1);
    const collars = [ends.p0, ends.p1].map((p) => ({
      p: p.toArray() as [number, number, number],
      yaw: Math.atan2(ends.dir.x, ends.dir.z),
    }));
    return {
      conduit: new THREE.TubeGeometry(curve, 40, 0.068, 18, false),
      core: new THREE.TubeGeometry(curve, 40, 0.03, 10, false),
      curve,
      collars,
      ends,
    };
  }, [from, to]);
  const bead = useRef<THREE.Group>(null);
  const trail = useRef<THREE.Group>(null);
  const hit = useRef<THREE.Mesh>(null);
  const conduitMat = useRef<THREE.MeshPhysicalMaterial>(null);
  const progress = useRef(0);
  const halo = useMemo(() => glowTexture(accent), [accent]);
  const beadColor = useMemo(
    () =>
      new THREE.Color(accent)
        .lerp(new THREE.Color("#ffffff"), 0.32)
        .multiplyScalar(2.7),
    [accent],
  );
  // 光珠飞完全程 1.15s，与 App 的 pauseMs(1150) 对齐：每一步协作珠子都在路上。
  const TRAVEL = 1.15;
  const TRAIL = 7;
  const reduced = useMemo(prefersReducedMotion, []);
  // step 变了或方向翻了都从头飞：同一个 step 内可能连续切换方向（如 permission 请求→工具执行）。
  useEffect(() => {
    progress.current = 0;
  }, [step, direction]);
  useFrame((_, delta) => {
    if (conduitMat.current) {
      const mat = conduitMat.current;
      mat.emissiveIntensity = THREE.MathUtils.damp(
        mat.emissiveIntensity,
        direction ? 2.1 : 0.9,
        6,
        delta,
      );
      mat.opacity = THREE.MathUtils.damp(
        mat.opacity,
        direction ? 0.82 : 0.55,
        6,
        delta,
      );
    }
    if (!bead.current || !curve) return;
    const at = (v: number) => (direction === 1 ? v : 1 - v);
    if (!direction) {
      if (hit.current) hit.current.visible = false;
      if (trail.current) trail.current.visible = false;
      return;
    }
    if (reduced) {
      // 减少动态效果：光珠直接亮在终点，不放拖尾和冲击环。
      curve.getPointAt(at(1), bead.current.position);
      bead.current.scale.setScalar(0.85);
      if (hit.current) hit.current.visible = false;
      if (trail.current) trail.current.visible = false;
      return;
    }
    if (trail.current) trail.current.visible = true;
    // 0–1 飞行（先加速后减速），1–1.45 在终点驻留脉冲后熄灭，等下一次调度重置。
    progress.current = Math.min(
      1.45,
      progress.current + Math.min(delta, 0.12) / TRAVEL,
    );
    const t = progress.current;
    if (t <= 1) {
      const eased = t * t * (3 - 2 * t);
      curve.getPointAt(at(eased), bead.current.position);
      bead.current.scale.setScalar(Math.sin(Math.PI * t) ** 0.35);
    } else {
      curve.getPointAt(at(1), bead.current.position);
      const u = (t - 1) / 0.45;
      bead.current.scale.setScalar(
        (1 - u) ** 1.2 * (0.75 + 0.6 * Math.exp(-u * 7)),
      );
    }
    // 彗尾：沿管道排一列渐小的光点，跟着主珠一起收放。
    if (trail.current) {
      trail.current.children.forEach((node, index) => {
        const sprite = node as THREE.Sprite;
        const k = index + 1;
        const p = t - k * 0.036;
        if (p <= 0.01) {
          sprite.visible = false;
          return;
        }
        sprite.visible = true;
        const tt = Math.min(1, p);
        curve.getPointAt(at(tt * tt * (3 - 2 * tt)), sprite.position);
        const fade = 1 - k / (TRAIL + 1);
        const env =
          p <= 1
            ? Math.sin(Math.PI * tt) ** 0.35
            : (1 - (p - 1) / 0.45) ** 1.2;
        sprite.scale.setScalar(0.52 * fade);
        (sprite.material as THREE.SpriteMaterial).opacity =
          0.7 * fade * env;
      });
    }
    // 到站冲击环：珠子抵达终点时在地面荡开一圈。
    if (hit.current) {
      if (t > 1) {
        const k = Math.min(1, (t - 1) / 0.45);
        hit.current.visible = true;
        hit.current.scale.setScalar(0.5 + k * 2.4);
        (hit.current.material as THREE.MeshBasicMaterial).opacity =
          (1 - k) ** 1.4 * 0.8;
      } else {
        hit.current.visible = false;
      }
    }
  });

  if (!conduit || !core || !ends) return null;
  return (
    <group>
      <mesh geometry={conduit} castShadow>
        <meshPhysicalMaterial
          ref={conduitMat}
          color="#8fdcff"
          roughness={0.1}
          metalness={0}
          transparent
          opacity={0.6}
          emissive="#2cc8ff"
          emissiveIntensity={1.0}
          envMapIntensity={1.2}
          depthWrite={false}
        />
      </mesh>
      <mesh geometry={core}>
        <meshBasicMaterial color={[0.085, 0.9, 1.9]} toneMapped={false} />
      </mesh>
      {collars.map((collar, index) => (
        <group key={index} position={collar.p} rotation={[0, collar.yaw, 0]}>
          <mesh position={[0, -0.045, 0]} rotation={[-Math.PI / 2, 0, 0]} material={MAT.silver} castShadow receiveShadow>
            <cylinderGeometry args={[0.18, 0.2, 0.03, 32]} />
          </mesh>
          <mesh position={[0, 0, index ? -0.02 : 0.02]} rotation={[Math.PI / 2, 0, 0]} material={MAT.gunmetal} castShadow>
            <cylinderGeometry args={[0.126, 0.126, 0.2, 24]} />
          </mesh>
          <mesh position={[0, 0, index ? -0.02 : 0.02]} rotation={[Math.PI / 2, 0, 0]} material={MAT.brass}>
            <cylinderGeometry args={[0.136, 0.136, 0.05, 24]} />
          </mesh>
          <mesh position={[0, 0.108, 0]} material={lamp}>
            <cylinderGeometry args={[0.038, 0.038, 0.014, 16]} />
          </mesh>
        </group>
      ))}
      <group visible={!!direction} ref={bead} scale={0}>
        <mesh>
          <sphereGeometry args={[0.155, 20, 16]} />
          <meshBasicMaterial color={beadColor} toneMapped={false} />
        </mesh>
        <sprite scale={0.9}>
          <spriteMaterial
            map={halo}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            opacity={0.9}
          />
        </sprite>
      </group>
      <group ref={trail} visible={false}>
        {Array.from({ length: TRAIL }, (_, index) => (
          <sprite key={index} scale={0}>
            <spriteMaterial
              map={halo}
              transparent
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              opacity={0}
            />
          </sprite>
        ))}
      </group>
      <mesh
        ref={hit}
        visible={false}
        position={[
          direction === 1 ? ends.p1.x : ends.p0.x,
          PLATFORM_TOP + 0.03,
          direction === 1 ? ends.p1.z : ends.p0.z,
        ]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <ringGeometry args={[0.2, 0.27, 48]} />
        <meshBasicMaterial
          color={beadColor}
          transparent
          opacity={0}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

const CODE_PLATE = plateGeometry(0.44, 0.19, 0.024, 0.04, 0.006);
const CODE_CHIP = plateGeometry(0.15, 0.15, 0.012, 0.028, 0.004);

function CodePlate({ id, accent }: { id: ModuleId; accent: string }) {
  const module = MODULES.find((item) => item.id === id);
  if (!module || id === "loop") return null;
  const position = FRONT.clone().multiplyScalar(wellRadius(id) + 0.02);
  position.y = PLATFORM_TOP + 0.026;
  return (
    <group position={position.toArray()} rotation={[-Math.PI / 2, 0, Math.PI / 4]}>
      <mesh geometry={CODE_PLATE} material={MAT.silver} castShadow receiveShadow />
      <mesh geometry={CODE_CHIP} material={MAT.recess} position={[-0.13, 0, 0.016]} />
      <mesh position={[-0.13, 0, 0.022]}>
        <planeGeometry args={[0.13, 0.13]} />
        <meshBasicMaterial color={accent} />
      </mesh>
      <Text
        position={[-0.13, 0, 0.026]}
        fontSize={0.095}
        font="/fonts/Arial-Bold.ttf"
        color="#ffffff"
        anchorX="center"
        anchorY="middle"
      >
        {CODES[id]}
      </Text>
      <Text
        position={[0.09, 0, 0.016]}
        fontSize={0.062}
        font="/fonts/Arial-Bold.ttf"
        color="#2a3038"
        anchorX="center"
        anchorY="middle"
        letterSpacing={0.04}
      >
        {module.title.toUpperCase()}
      </Text>
    </group>
  );
}

function HarnessModule({
  module,
  hovered,
  selected,
  active,
  step,
  onHover,
  onSelect,
}: {
  module: StudioModule;
  hovered: boolean;
  selected: boolean;
  active: boolean;
  step: number;
  onHover: (id: ModuleId | null) => void;
  onSelect: (id: ModuleId | null) => void;
}) {
  const group = useRef<THREE.Group>(null);
  const focus = useRef<THREE.Mesh>(null);
  const ripple = useRef<THREE.Mesh>(null);
  const arcs = useRef<THREE.Group>(null);
  const light = useRef<THREE.PointLight>(null);
  const rippleLevel = useRef(0);
  const spring = useRef({ y: SEAT_Y + 0.5, v: 0 });
  const radius = wellRadius(module.id);
  const isLoop = module.id === "loop";
  const reduced = useMemo(prefersReducedMotion, []);
  const lift =
    SEAT_Y + 0.5 + (active ? 0.13 : hovered || selected ? 0.06 : 0);
  const focusMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(module.accent),
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    [module.accent],
  );
  const rippleMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(module.accent),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [module.accent],
  );
  const arcMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(module.accent).lerp(
          new THREE.Color("#ffffff"),
          0.18,
        ),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [module.accent],
  );
  useEffect(
    () => () => {
      rippleMat.dispose();
      arcMat.dispose();
    },
    [rippleMat, arcMat],
  );

  useFrame(({ clock }, delta) => {
    if (group.current) {
      if (reduced) {
        spring.current.y = lift;
        spring.current.v = 0;
        group.current.position.y = lift;
      } else {
        // 欠阻尼弹簧：模块被唤醒时带一点回弹，机械感更足。
        const dt = Math.min(delta, 0.05);
        const s = spring.current;
        s.v += (lift - s.y) * 130 * dt - s.v * 13 * dt;
        s.y += s.v * dt;
        group.current.position.y = s.y;
      }
    }
    if (focus.current) {
      const mat = focus.current.material as THREE.MeshBasicMaterial;
      mat.opacity = THREE.MathUtils.damp(
        mat.opacity,
        hovered || selected || active ? 0.95 : 0,
        5.5,
        delta,
      );
    }
    if (ripple.current) {
      // 激活期间一圈圈往外推的涟漪；退出时靠 rippleLevel 平滑熄灭。
      rippleLevel.current = THREE.MathUtils.damp(
        rippleLevel.current,
        active ? 1 : 0,
        6,
        delta,
      );
      if (reduced) {
        ripple.current.scale.setScalar(1.2);
        (ripple.current.material as THREE.MeshBasicMaterial).opacity =
          0.38 * rippleLevel.current;
      } else {
        const phase = (clock.elapsedTime % 1.6) / 1.6;
        ripple.current.scale.setScalar(1 + phase * 0.9);
        (ripple.current.material as THREE.MeshBasicMaterial).opacity =
          0.5 * (1 - phase) * rippleLevel.current;
      }
    }
    if (arcs.current) {
      // 旋转的短弧环：模块工作时像仪表盘一样转起来。
      if (!reduced) arcs.current.rotation.y += delta * 1.5;
      arcMat.opacity = THREE.MathUtils.damp(
        arcMat.opacity,
        active ? (reduced ? 0.8 : 0.9) : 0,
        5,
        delta,
      );
    }
    if (light.current) {
      // 激活时从模块上方打一束同色光，把周围照亮。
      light.current.intensity = THREE.MathUtils.damp(
        light.current.intensity,
        active ? 1.7 : 0,
        4,
        delta,
      );
    }
  });

  return (
    <group position={module.position}>
      <pointLight
        ref={light}
        position={[0, PLATFORM_TOP + 1.55, 0]}
        color={module.accent}
        intensity={0}
        distance={3.2}
        decay={2}
      />
      <mesh
        ref={focus}
        position={[0, PLATFORM_TOP + 0.012, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={focusMat}
      >
        <ringGeometry args={[radius + 0.015, radius + 0.045, 110, 1]} />
      </mesh>
      <mesh
        ref={ripple}
        position={[0, PLATFORM_TOP + 0.02, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={rippleMat}
      >
        <ringGeometry args={[radius + 0.05, radius + 0.115, 96, 1]} />
      </mesh>
      <group ref={arcs} position={[0, PLATFORM_TOP + 0.016, 0]}>
        <group rotation={[-Math.PI / 2, 0, 0]}>
          {[0, 1, 2, 3, 4, 5].map((index) => (
            <mesh
              key={index}
              rotation={[0, 0, (index * Math.PI * 2) / 6]}
              material={arcMat}
            >
              <ringGeometry
                args={[radius + 0.055, radius + 0.1, 18, 1, 0, Math.PI / 4.6]}
              />
            </mesh>
          ))}
        </group>
      </group>
      <CodePlate id={module.id} accent={module.accent} />
      <group
        ref={group}
        position={[0, SEAT_Y + 0.5, 0]}
        onPointerOver={(event) => {
          event.stopPropagation();
          onHover(module.id);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          onHover(null);
          document.body.style.cursor = "auto";
        }}
        onClick={(event) => {
          event.stopPropagation();
          if (event.delta < 5) onSelect(selected ? null : module.id);
        }}
      >
        <group rotation={[0, Math.PI / 4 + (isLoop ? 0 : 0.32), 0]}>
          <ModuleBody
            id={module.id}
            accent={module.accent}
            active={active}
            step={step}
          />
        </group>
      </group>
    </group>
  );
}

// Use one DOM layer so all labels share the same camera and collision pass.
function LabelLayout({ layer }: { layer: RefObject<HTMLDivElement | null> }) {
  const point = useMemo(() => new THREE.Vector3(), []);
  const { size } = useThree();
  useFrame(({ camera }) => {
    if (!layer.current || !(camera instanceof THREE.PerspectiveCamera)) return;
    camera.updateMatrixWorld();
    const elevation = -camera.getWorldDirection(point).y;
    const tan = Math.tan((camera.fov * Math.PI) / 360);
    const used: { x: number; y: number; half: number }[] = [];
    for (const node of Array.from(layer.current.children)) {
      const el = node as HTMLButtonElement;
      const module = MODULES.find((m) => m.id === el.dataset.module);
      if (!module) continue;
      const r = wellRadius(module.id);
      point
        .set(...module.position)
        .setY(PLATFORM_TOP)
        .multiplyScalar(SCENE_SCALE);
      const distance = camera.position.distanceTo(point);
      const scale = size.height / (2 * distance * tan);
      point.project(camera);
      const x = ((point.x + 1) * size.width) / 2;
      const baseY = ((1 - point.y) * size.height) / 2;
      // On portrait screens keep the back row captions outside the ring.
      const above =
        scale < 58 &&
        module.id !== "loop" &&
        point.y > 0.04 &&
        layer.current.childElementCount > 1;
      const y = above
        ? baseY -
          scale * (r * elevation + (module.id === "host" ? 1.02 : 0.67)) -
          12
        : baseY + r * scale * elevation + 16;
      const half = el.offsetWidth / 2;
      const overlap = used.some(
        (b) => Math.abs(x - b.x) < half + b.half + 4 && Math.abs(y - b.y) < 30,
      );
      el.style.visibility =
        overlap || y > size.height - 14 || y < 12 || x < 0 || x > size.width
          ? "hidden"
          : "visible";
      if (el.style.visibility === "visible") {
        used.push({ x, y, half });
        el.style.transform = `translate3d(${Math.round(Math.max(half, Math.min(size.width - half, x)))}px,${Math.round(y)}px,0) translate(-50%,-50%)`;
      }
    }
  });
  return null;
}

function CameraRig({
  separated,
  selected,
  reset,
}: {
  separated: boolean;
  selected: ModuleId | null;
  reset: number;
}) {
  const { camera, size } = useThree();
  const controls = useThree(
    (state) => state.controls,
  ) as OrbitControlsImpl | null;
  const animating = useRef(true);
  const home = useRef(true);
  const offset = useMemo(() => new THREE.Vector3(), []);
  const module = MODULES.find((item) => item.id === selected);
  const target = useMemo(
    () =>
      module
        ? new THREE.Vector3(...module.position)
            .setY(separated ? 0.41 : 0)
            .multiplyScalar(SCENE_SCALE)
        : new THREE.Vector3(0, -0.95, 0),
    [module, separated],
  );
  const tan = Math.tan((FOV * Math.PI) / 360);
  const aspect = size.width / size.height;
  const homeDistance = Math.max(
    13.9 / (2 * tan),
    18.8 / (2 * tan * aspect),
  );
  const distance = module
    ? homeDistance * (separated ? 0.42 : module.id === "loop" ? 0.4 : 0.34)
    : homeDistance;

  useEffect(() => {
    home.current = true;
  }, [reset]);
  useEffect(() => {
    animating.current = true;
  }, [distance, selected, reset, separated]);
  useEffect(() => {
    if (!controls) return;
    const cancel = () => {
      animating.current = false;
      home.current = false;
    };
    controls.addEventListener("start", cancel);
    return () => controls.removeEventListener("start", cancel);
  }, [controls]);

  useFrame((_, delta) => {
    if (
      !controls ||
      !animating.current ||
      !(camera instanceof THREE.PerspectiveCamera)
    )
      return;
    const f = 1 - Math.exp(-5 * delta);
    offset.subVectors(camera.position, controls.target);
    if (home.current) {
      offset.copy(HOME_DIR).multiplyScalar(offset.length());
    }
    const length = THREE.MathUtils.damp(offset.length(), distance, 5, delta);
    offset.setLength(length);
    controls.target.lerp(target, f);
    camera.position.copy(controls.target).add(offset);
    controls.update();
    if (
      Math.abs(length - distance) < 0.05 &&
      controls.target.distanceTo(target) < 0.005 &&
      (!home.current || offset.clone().normalize().distanceTo(HOME_DIR) < 0.01)
    ) {
      animating.current = false;
      home.current = false;
    }
  });
  return null;
}
