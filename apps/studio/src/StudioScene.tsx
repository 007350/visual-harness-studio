import { Environment, Lightformer, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  Bloom,
  EffectComposer,
  N8AO,
  ToneMapping,
  Vignette,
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
import { ModuleBody } from "./scene/bodies.tsx";
import { MAT, canvasTexture, lampMaterial } from "./scene/materials.ts";

type SceneProps = {
  visible: ModuleId[];
  selected: ModuleId | null;
  hovered: ModuleId | null;
  motion: Motion;
  labels: boolean;
  reset: number;
  onHover: (id: ModuleId | null) => void;
  onSelect: (id: ModuleId | null) => void;
};

const SCENE_SCALE = 1.42;
const DEFAULT_ZOOM = 56;
const BACKDROP = "#cbd4de";

const dockRadius = (id: ModuleId) => (id === "loop" ? 1.25 : 1.04);
const HOME = new THREE.Vector3(7.6, 9.7, 7.6).multiplyScalar(2.5);

export function StudioScene(props: SceneProps) {
  const visibleModules = MODULES.filter((module) =>
    props.visible.includes(module.id),
  );
  const floorTexture = useFloorTexture();

  const layer = useRef<HTMLDivElement>(null);
  const { events, running, separated, demo } = props.motion;
  const transfers = transfersFor(events.at(-1), running);
  const isActive = (id: ModuleId) =>
    id === "loop" ? running : !!transfers[id] || demo?.id === id;
  return (
    <>
      <Canvas
        orthographic
        shadows
        dpr={[1, 1.5]}
        camera={{
          position: HOME.toArray(),
          zoom: DEFAULT_ZOOM,
          near: 0.1,
          far: 90,
        }}
        gl={{
          antialias: false,
          toneMapping: THREE.NoToneMapping,
          powerPreference: "high-performance",
        }}
        onPointerMissed={() => props.onSelect(null)}
        style={{ width: "100%", height: "100%" }}
      >
        <color attach="background" args={[BACKDROP]} />
        <fog attach="fog" args={[BACKDROP, 49, 72]} />
        <ambientLight intensity={0.32} />
        <hemisphereLight args={["#ffffff", "#9aa6b6", 0.52]} />
        <directionalLight
          castShadow
          position={[-3.8, 11, 4]}
          intensity={2.35}
          color="#fff8ee"
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
          shadow-bias={-0.00025}
          shadow-normalBias={0.015}
          shadow-radius={3}
          shadow-camera-near={1}
          shadow-camera-far={60}
          shadow-camera-left={-10}
          shadow-camera-right={10}
          shadow-camera-top={10}
          shadow-camera-bottom={-10}
        />
        <directionalLight
          position={[-6.4, 4.6, -5.2]}
          intensity={0.95}
          color="#cfe0ff"
        />
        <directionalLight
          position={[-2.4, 2.4, 6.4]}
          intensity={0.3}
          color="#edf3ff"
        />
        <directionalLight
          position={[4.8, 1.6, -4.6]}
          intensity={0.2}
          color="#dbe8ff"
        />
        <Environment resolution={256} environmentIntensity={0.78}>
          <Lightformer
            form="rect"
            intensity={4.6}
            position={[0, 7.8, 1.4]}
            scale={[14, 0.65, 1]}
            color="#fffaf2"
          />
          <Lightformer
            form="rect"
            intensity={3.8}
            position={[7.2, 3.4, 1.2]}
            scale={[0.55, 8, 1]}
            rotation={[0, -Math.PI / 2, 0]}
            color="#eef4ff"
          />
          <Lightformer
            form="rect"
            intensity={2.2}
            position={[-7.2, 2.8, -2.2]}
            scale={[0.55, 7, 1]}
            rotation={[0, Math.PI / 2, 0]}
            color="#ffffff"
          />
          <Lightformer
            form="rect"
            intensity={1.3}
            position={[0, 1.4, 7.4]}
            scale={[9, 0.4, 1]}
            color="#eaf2ff"
          />
          <Lightformer
            form="ring"
            intensity={1.8}
            position={[0, 6.2, -3.2]}
            scale={3.6}
            color="#ffffff"
          />
          <Lightformer
            form="rect"
            intensity={0.6}
            position={[0, -2.2, 3]}
            scale={[8, 3, 1]}
            color="#aebdd2"
          />
        </Environment>

        <group scale={SCENE_SCALE}>
          {/* 精密加工台面 */}
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            position={[0, -0.69, 0]}
            receiveShadow
          >
            <planeGeometry args={[96, 96]} />
            <meshStandardMaterial
              map={floorTexture ?? undefined}
              color="#ffffff"
              roughness={0.86}
              metalness={0.02}
              envMapIntensity={0.72}
            />
          </mesh>
          <FloorDecor />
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
                events,
                running,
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
            aoRadius={0.46}
            distanceFalloff={0.9}
            intensity={1.15}
            quality="medium"
            halfRes
          />
          <Bloom
            mipmapBlur
            luminanceThreshold={1.15}
            luminanceSmoothing={0.2}
            intensity={0.25}
            radius={0.6}
          />
          <Vignette offset={0.3} darkness={0.18} />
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
          minZoom={8}
          maxZoom={300}
          minPolarAngle={0.25}
          maxPolarAngle={1.24}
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
                className={`module-label${props.selected === id || active ? " active" : ""}`}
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

function useFloorTexture() {
  return useMemo(
    () =>
      canvasTexture("floor-studio-gradient", 512, 512, (ctx, w, h) => {
        const g = ctx.createRadialGradient(
          w / 2,
          h / 2,
          w * 0.008,
          w / 2,
          h / 2,
          w * 0.5,
        );
        g.addColorStop(0, "#ffffff");
        g.addColorStop(0.045, "#f5faff");
        g.addColorStop(0.1, "#e2efff");
        g.addColorStop(0.17, "#d3e3f6");
        g.addColorStop(0.27, "#cdd6e1");
        g.addColorStop(0.42, "#b6c1d0");
        g.addColorStop(0.7, "#a7b3c3");
        g.addColorStop(1, "#9daabb");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }),
    [],
  );
}

function FloorDecor() {
  const ticks = useMemo(
    () => Array.from({ length: 72 }, (_, i) => (i * Math.PI * 2) / 72),
    [],
  );
  return (
    <group position={[0, -0.686, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <mesh>
        <ringGeometry args={[2.62, 2.65, 128]} />
        <meshBasicMaterial
          color="#5f6d80"
          transparent
          opacity={0.18}
          depthWrite={false}
        />
      </mesh>
      <mesh>
        <ringGeometry args={[2.72, 2.73, 128]} />
        <meshBasicMaterial
          color="#ffffff"
          transparent
          opacity={0.7}
          depthWrite={false}
        />
      </mesh>
      <mesh>
        <ringGeometry args={[5.24, 5.27, 160]} />
        <meshBasicMaterial
          color="#5f6d80"
          transparent
          opacity={0.16}
          depthWrite={false}
        />
      </mesh>
      <mesh>
        <ringGeometry args={[6.12, 6.14, 160]} />
        <meshBasicMaterial
          color="#5f6d80"
          transparent
          opacity={0.22}
          depthWrite={false}
        />
      </mesh>
      {ticks.map((angle, index) => (
        <mesh
          key={angle}
          position={[Math.cos(angle) * 5.62, Math.sin(angle) * 5.62, 0]}
          rotation={[0, 0, angle]}
        >
          <planeGeometry
            args={[
              index % 6 === 0 ? 0.26 : 0.14,
              index % 6 === 0 ? 0.04 : 0.022,
            ]}
          />
          <meshBasicMaterial
            color="#5f6d80"
            transparent
            opacity={0.32}
            depthWrite={false}
          />
        </mesh>
      ))}
      {[0, Math.PI / 2].map((angle) => (
        <mesh key={angle} rotation={[0, 0, angle]}>
          <planeGeometry args={[13.2, 0.016]} />
          <meshBasicMaterial
            color="#5f6d80"
            transparent
            opacity={0.16}
            depthWrite={false}
          />
        </mesh>
      ))}
      <mesh>
        <ringGeometry args={[1.42, 1.445, 128]} />
        <meshBasicMaterial
          color="#ffffff"
          transparent
          opacity={0.65}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

// A fixed chassis carries the cable socket while each instrument lifts independently.
function Dock({ id, accent }: { id: ModuleId; accent: string }) {
  const r = dockRadius(id);
  const shadow = useMemo(
    () =>
      canvasTexture("dock-ao", 256, 256, (ctx) => {
        const gradient = ctx.createRadialGradient(128, 128, 65, 128, 128, 128);
        gradient.addColorStop(0, "#192a46aa");
        gradient.addColorStop(0.38, "#192a463c");
        gradient.addColorStop(1, "#192a4600");
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 256, 256);
      }),
    [],
  );
  return (
    <group>
      <mesh position={[0.03, -0.682, -0.04]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3.1 * r, 3.1 * r]} />
        <meshBasicMaterial transparent map={shadow} depthWrite={false} />
      </mesh>
      <mesh position={[0, -0.625, 0]} material={MAT.gunmetal} castShadow>
        <cylinderGeometry args={[r * 0.99, r * 0.96, 0.104, 96]} />
      </mesh>
      <mesh
        position={[0, -0.54, 0]}
        material={MAT.ceramic}
        castShadow
        receiveShadow
      >
        <cylinderGeometry args={[r * 0.978, r, 0.074, 96]} />
      </mesh>
      <mesh position={[0, -0.581, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[r * 0.991, 0.015, 8, 96]} />
        <meshBasicMaterial color={accent} />
      </mesh>
      <mesh
        position={[0, -0.508, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={MAT.silver}
      >
        <torusGeometry args={[r * 0.95, 0.012, 8, 96]} />
      </mesh>
    </group>
  );
}

function pipeBasePoints(from: ModuleId, to: ModuleId, lift = 0) {
  const start = MODULES.find((module) => module.id === from);
  const end = MODULES.find((module) => module.id === to);
  if (!start || !end) return null;
  const a = new THREE.Vector3(...start.position);
  const b = new THREE.Vector3(...end.position);
  const dir = b.clone().sub(a).setY(0).normalize();
  const p0 = a
    .clone()
    .add(dir.clone().multiplyScalar(dockRadius(from) - 0.035));
  const p1 = b.clone().sub(dir.clone().multiplyScalar(dockRadius(to) - 0.035));
  p0.y = -0.57 + lift;
  p1.y = -0.57 + lift;
  const mid = p0.clone().lerp(p1, 0.5);
  mid.x -= dir.z * 0.155;
  mid.z += dir.x * 0.155;
  mid.y = -0.49 + lift;
  return { p0, mid, p1 };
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
  const { conduit, stripe, curve, collars } = useMemo(() => {
    const base = pipeBasePoints(from, to);
    const upper = pipeBasePoints(from, to, 0.056);
    if (!base || !upper)
      return { conduit: null, stripe: null, curve: null, collars: [] };
    const main = new THREE.QuadraticBezierCurve3(base.p0, base.mid, base.p1);
    const line = new THREE.QuadraticBezierCurve3(upper.p0, upper.mid, upper.p1);
    const up = new THREE.Vector3(0, 1, 0);
    const collars = [0.06, 0.94].map((t) => {
      const p = main.getPointAt(t);
      const tangent = main.getTangentAt(t);
      const quaternion = new THREE.Quaternion().setFromUnitVectors(up, tangent);
      return { p: p.toArray() as [number, number, number], quaternion };
    });
    return {
      conduit: new THREE.TubeGeometry(main, 44, 0.052, 16, false),
      stripe: new THREE.TubeGeometry(line, 44, 0.015, 8, false),
      curve: main,
      collars,
    };
  }, [from, to]);
  const bead = useRef<THREE.Mesh>(null);
  const progress = useRef(0);
  useEffect(() => {
    progress.current = 0;
  }, [step]);
  useFrame((_, delta) => {
    if (!bead.current || !curve || !direction) return;
    progress.current = Math.min(
      1,
      progress.current + Math.min(delta, 0.12) / 0.5,
    );
    curve.getPointAt(
      direction === 1 ? progress.current : 1 - progress.current,
      bead.current.position,
    );
    bead.current.position.y += 0.055;
    bead.current.scale.setScalar(Math.sin(Math.PI * progress.current) ** 0.35);
  });

  if (!conduit || !stripe) return null;
  return (
    <group>
      <mesh
        geometry={conduit}
        material={MAT.conduit}
        castShadow
        receiveShadow
      />
      <mesh geometry={stripe}>
        <meshBasicMaterial color={accent} />
      </mesh>
      {collars.map((collar, index) => (
        <group key={index} position={collar.p} quaternion={collar.quaternion}>
          <mesh material={MAT.gunmetal} castShadow>
            <cylinderGeometry args={[0.091, 0.091, 0.214, 18]} />
          </mesh>
          {[-0.076, 0.076].map((y) => (
            <mesh key={y} position={[0, y, 0]} material={MAT.brushed}>
              <cylinderGeometry args={[0.096, 0.096, 0.046, 24]} />
            </mesh>
          ))}
          <mesh material={lamp}>
            <cylinderGeometry args={[0.093, 0.093, 0.026, 24]} />
          </mesh>
        </group>
      ))}
      <mesh visible={!!direction} ref={bead} scale={0}>
        <sphereGeometry args={[0.078, 18, 14]} />
        <meshBasicMaterial color={[1.1, 2, 3.5]} />
      </mesh>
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
  const radius = dockRadius(module.id);
  const isLoop = module.id === "loop";
  const lift = hovered || selected || active ? 0.035 : 0;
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

  useFrame((_, delta) => {
    if (group.current) {
      group.current.position.y = THREE.MathUtils.damp(
        group.current.position.y,
        lift,
        8,
        delta,
      );
    }
    if (focus.current) {
      const mat = focus.current.material as THREE.MeshBasicMaterial;
      mat.opacity = THREE.MathUtils.damp(
        mat.opacity,
        hovered || selected || active ? 0.85 : 0,
        8,
        delta,
      );
    }
  });

  return (
    <group position={module.position}>
      <mesh
        ref={focus}
        position={[0, -0.675, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={focusMat}
      >
        <ringGeometry args={[radius + 0.02, radius + 0.05, 110, 1]} />
      </mesh>
      <Dock id={module.id} accent={module.accent} />
      <group
        ref={group}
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
  useFrame(({ camera, size }) => {
    if (!layer.current || !(camera instanceof THREE.OrthographicCamera)) return;
    camera.updateMatrixWorld();
    const elevation = -camera.getWorldDirection(point).y;
    const scale = SCENE_SCALE * camera.zoom;
    const used: { x: number; y: number; half: number }[] = [];
    for (const node of Array.from(layer.current.children)) {
      const el = node as HTMLButtonElement;
      const module = MODULES.find((m) => m.id === el.dataset.module);
      if (!module) continue;
      const r = dockRadius(module.id);
      point
        .set(...module.position)
        .setY(-0.63)
        .multiplyScalar(SCENE_SCALE)
        .project(camera);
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
        : new THREE.Vector3(0, -0.22, 0),
    [module, separated],
  );
  const fit =
    Math.min((size.width - 24) / 10.5, (size.height - 140) / 7.55) /
    SCENE_SCALE;
  const zoom = Math.max(
    10,
    module
      ? Math.min(
          230,
          fit * (separated ? 1.86 : module.id === "loop" ? 2.12 : 2.48),
        )
      : fit,
  );

  useEffect(() => {
    home.current = true;
  }, [reset]);
  useEffect(() => {
    animating.current = true;
  }, [zoom, selected, reset, separated]);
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
      !(camera instanceof THREE.OrthographicCamera)
    )
      return;
    const f = 1 - Math.exp(-5 * delta);
    offset.subVectors(camera.position, controls.target);
    if (home.current) offset.lerp(HOME, f);
    controls.target.lerp(target, f);
    camera.position.copy(controls.target).add(offset);
    camera.zoom = THREE.MathUtils.lerp(camera.zoom, zoom, f);
    camera.updateProjectionMatrix();
    controls.update();
    if (
      Math.abs(camera.zoom - zoom) < 0.08 &&
      controls.target.distanceTo(target) < 0.005 &&
      (!home.current || offset.distanceTo(HOME) < 0.01)
    ) {
      animating.current = false;
      home.current = false;
    }
  });
  return null;
}
