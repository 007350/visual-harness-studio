import { ContactShadows, Environment, Html, Lightformer, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Bloom, EffectComposer, N8AO, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import { useEffect, useMemo, useRef, type CSSProperties } from "react";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import { MODULES, PIPE_LINKS, type ModuleId, type StudioModule } from "./modules.ts";
import { ModuleBody } from "./scene/bodies.tsx";
import { MAT, accentMaterials, canvasTexture, glowTexture, lampMaterial } from "./scene/materials.ts";

type SceneProps = {
  visible: ModuleId[];
  selected: ModuleId | null;
  hovered: ModuleId | null;
  loopActive: boolean;
  onHover: (id: ModuleId | null) => void;
  onSelect: (id: ModuleId | null) => void;
};

const SCENE_SCALE = 1.42;
const DEFAULT_ZOOM = 64;
const SELECTED_ZOOM = 70;
const BACKDROP = "#cbd4de";

type ModuleLayout = {
  radius: number;
  labelY: number;
};

const LAYOUT: Record<ModuleId, ModuleLayout> = {
  loop: { radius: 1.22, labelY: 1.62 },
  context: { radius: 0.9, labelY: 1.46 },
  model: { radius: 0.9, labelY: 1.04 },
  permission: { radius: 0.96, labelY: 1.58 },
  tools: { radius: 0.9, labelY: 1.46 },
  session: { radius: 0.9, labelY: 1.26 },
  orchestration: { radius: 0.92, labelY: 1.5 },
  host: { radius: 0.9, labelY: 1.62 },
};

export function StudioScene(props: SceneProps) {
  const visibleModules = MODULES.filter((module) => props.visible.includes(module.id));
  const floorTexture = useFloorTexture();

  return (
    <Canvas
      orthographic
      shadows
      dpr={[1, 2]}
      camera={{ position: [7.6, 8.4, 7.6], zoom: DEFAULT_ZOOM, near: 0.1, far: 90 }}
      gl={{
        antialias: true,
        toneMapping: THREE.NoToneMapping,
        powerPreference: "high-performance",
      }}
      onPointerMissed={() => props.onSelect(null)}
      style={{ width: "100%", height: "100%" }}
    >
      <color attach="background" args={[BACKDROP]} />
      <fog attach="fog" args={[BACKDROP, 24, 48]} />
      <ambientLight intensity={0.12} />
      <hemisphereLight args={["#ffffff", "#9aa6b6", 0.24]} />
      <directionalLight
        castShadow
        position={[5.6, 10.6, 4.8]}
        intensity={1.95}
        color="#fff8ee"
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-bias={-0.00025}
        shadow-normalBias={0.015}
        shadow-radius={3}
        shadow-camera-near={1}
        shadow-camera-far={60}
        shadow-camera-left={-22}
        shadow-camera-right={22}
        shadow-camera-top={22}
        shadow-camera-bottom={-22}
      />
      <directionalLight position={[-6.4, 4.6, -5.2]} intensity={0.95} color="#cfe0ff" />
      <directionalLight position={[-2.4, 2.4, 6.4]} intensity={0.3} color="#edf3ff" />
      <directionalLight position={[4.8, 1.6, -4.6]} intensity={0.2} color="#dbe8ff" />
      <Environment resolution={256} environmentIntensity={0.78}>
        <Lightformer form="rect" intensity={4.6} position={[0, 7.8, 1.4]} scale={[14, 0.65, 1]} color="#fffaf2" />
        <Lightformer form="rect" intensity={3.8} position={[7.2, 3.4, 1.2]} scale={[0.55, 8, 1]} rotation={[0, -Math.PI / 2, 0]} color="#eef4ff" />
        <Lightformer form="rect" intensity={2.2} position={[-7.2, 2.8, -2.2]} scale={[0.55, 7, 1]} rotation={[0, Math.PI / 2, 0]} color="#ffffff" />
        <Lightformer form="rect" intensity={1.3} position={[0, 1.4, 7.4]} scale={[9, 0.4, 1]} color="#eaf2ff" />
        <Lightformer form="ring" intensity={1.8} position={[0, 6.2, -3.2]} scale={3.6} color="#ffffff" />
        <Lightformer form="rect" intensity={0.6} position={[0, -2.2, 3]} scale={[8, 3, 1]} color="#aebdd2" />
      </Environment>

      <group scale={SCENE_SCALE}>
        {/* 精密加工台面 */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.53, 0]} receiveShadow>
          <planeGeometry args={[96, 96]} />
          <meshStandardMaterial
            map={floorTexture ?? undefined}
            color="#ffffff"
            roughness={0.58}
            metalness={0.12}
            envMapIntensity={0.55}
          />
        </mesh>
        <FloorDecor />
        <SceneMotes />
        <ContactShadows
          position={[0, -0.522, 0]}
          opacity={0.62}
          scale={24}
          blur={1.9}
          far={2.6}
          resolution={512}
          color="#1c2736"
        />
        <Html position={[0, -8, 0]}>{null}</Html>
        {PIPE_LINKS.filter(
          ([from, to]) => props.visible.includes(from) && props.visible.includes(to),
        ).map(([from, to], index) => (
          <Pipe key={`${from}-${to}`} from={from} to={to} delay={index * 0.16} />
        ))}
        {visibleModules.map((module) => (
          <HarnessModule
            key={`module-${module.id}`}
            module={module}
            hovered={props.hovered === module.id}
            selected={props.selected === module.id}
            active={props.loopActive && module.id === "loop"}
            onHover={props.onHover}
            onSelect={props.onSelect}
          />
        ))}
      </group>
      <EffectComposer multisampling={4}>
        <N8AO aoRadius={0.46} distanceFalloff={0.9} intensity={1.5} quality="medium" halfRes={false} />
        <Bloom mipmapBlur luminanceThreshold={1.15} luminanceSmoothing={0.2} intensity={0.36} radius={0.6} />
        <Vignette offset={0.3} darkness={0.3} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
      <CameraRig selected={props.selected} />
      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        enablePan
        minZoom={34}
        maxZoom={150}
        maxPolarAngle={Math.PI / 2.15}
      />
    </Canvas>
  );
}

function useFloorTexture() {
  return useMemo(
    () =>
      canvasTexture("floor-studio-gradient", 512, 512, (ctx, w, h) => {
        const g = ctx.createRadialGradient(w / 2, h / 2, w * 0.008, w / 2, h / 2, w * 0.5);
        g.addColorStop(0, "#ffffff");
        g.addColorStop(0.045, "#f4f6f9");
        g.addColorStop(0.1, "#e8edf3");
        g.addColorStop(0.17, "#dbe2eb");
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
    <group position={[0, -0.526, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <mesh>
        <ringGeometry args={[2.62, 2.65, 128]} />
        <meshBasicMaterial color="#5f6d80" transparent opacity={0.38} depthWrite={false} />
      </mesh>
      <mesh>
        <ringGeometry args={[2.72, 2.73, 128]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.7} depthWrite={false} />
      </mesh>
      <mesh>
        <ringGeometry args={[5.24, 5.27, 160]} />
        <meshBasicMaterial color="#5f6d80" transparent opacity={0.3} depthWrite={false} />
      </mesh>
      <mesh>
        <ringGeometry args={[6.12, 6.14, 160]} />
        <meshBasicMaterial color="#5f6d80" transparent opacity={0.22} depthWrite={false} />
      </mesh>
      {ticks.map((angle, index) => (
        <mesh
          key={angle}
          position={[Math.cos(angle) * 5.62, Math.sin(angle) * 5.62, 0]}
          rotation={[0, 0, angle]}
        >
          <planeGeometry args={[index % 6 === 0 ? 0.26 : 0.14, index % 6 === 0 ? 0.04 : 0.022]} />
          <meshBasicMaterial color="#5f6d80" transparent opacity={0.32} depthWrite={false} />
        </mesh>
      ))}
      {[0, Math.PI / 2].map((angle) => (
        <mesh key={angle} rotation={[0, 0, angle]}>
          <planeGeometry args={[13.2, 0.016]} />
          <meshBasicMaterial color="#5f6d80" transparent opacity={0.16} depthWrite={false} />
        </mesh>
      ))}
      <mesh>
        <ringGeometry args={[1.42, 1.445, 128]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.65} depthWrite={false} />
      </mesh>
    </group>
  );
}

function SceneMotes() {
  const count = 34;
  const texture = useMemo(() => glowTexture("#ffffff"), []);
  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    return geo;
  }, [count]);
  const seeds = useMemo(
    () =>
      Array.from({ length: count }, () => ({
        angle: Math.random() * Math.PI * 2,
        radius: 1.4 + Math.random() * 4.6,
        y: Math.random() * 3.1,
        speed: 0.035 + Math.random() * 0.045,
        phase: Math.random() * Math.PI * 2,
        sway: 0.04 + Math.random() * 0.1,
      })),
    [count],
  );

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const attr = geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < count; i += 1) {
      const seed = seeds[i];
      const y = ((seed.y + t * seed.speed) % 3.2) - 0.4;
      const angle = seed.angle + Math.sin(t * 0.16 + seed.phase) * 0.18;
      const radius = seed.radius + Math.sin(t * 0.3 + seed.phase) * seed.sway;
      attr.setXYZ(i, Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    }
    attr.needsUpdate = true;
  });

  return (
    <points geometry={geometry}>
      <pointsMaterial
        map={texture ?? undefined}
        color="#ffffff"
        size={0.16}
        transparent
        opacity={0.32}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        sizeAttenuation
      />
    </points>
  );
}

function LoopOrbit() {
  const group = useRef<THREE.Group>(null);
  const arcs = useMemo(() => [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3], []);
  useFrame(({ clock }) => {
    if (group.current) group.current.rotation.y = clock.elapsedTime * 0.12;
  });
  return (
    <group ref={group} position={[0, -0.5, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      {arcs.map((start) => (
        <mesh key={start} rotation={[0, 0, start]}>
          <ringGeometry args={[2.02, 2.05, 64, 1, 0, Math.PI * 0.36]} />
          <meshBasicMaterial color="#3d6fb5" transparent opacity={0.4} depthWrite={false} />
        </mesh>
      ))}
      {arcs.map((start) => (
        <mesh key={`inner-${start}`} rotation={[0, 0, -start - 0.55]}>
          <ringGeometry args={[2.14, 2.16, 64, 1, 0, Math.PI * 0.2]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.7} depthWrite={false} />
        </mesh>
      ))}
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
  const p0 = a.clone().add(dir.clone().multiplyScalar(LAYOUT[from].radius + 0.04));
  const p1 = b.clone().sub(dir.clone().multiplyScalar(LAYOUT[to].radius - 0.06));
  p0.y = -0.462 + lift;
  p1.y = -0.448 + lift;
  const mid = p0.clone().lerp(p1, 0.5);
  mid.y = -0.446 + lift;
  return { p0, mid, p1 };
}

function Pipe({ from, to, delay }: { from: ModuleId; to: ModuleId; delay: number }) {
  const accent = MODULES.find((module) => module.id === from)?.accent ?? "#2f7fe0";
  const lamp = useMemo(() => lampMaterial(accent, 2.4, 0.16), [accent]);
  const { conduit, stripe, curve, collars } = useMemo(() => {
    const base = pipeBasePoints(from, to);
    const upper = pipeBasePoints(from, to, 0.056);
    if (!base || !upper) return { conduit: null, stripe: null, curve: null, collars: [] };
    const main = new THREE.QuadraticBezierCurve3(base.p0, base.mid, base.p1);
    const line = new THREE.QuadraticBezierCurve3(upper.p0, upper.mid, upper.p1);
    const up = new THREE.Vector3(0, 1, 0);
    const collars = [0.26, 0.5, 0.74].map((t) => {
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
  const beads = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (!beads.current || !curve) return;
    beads.current.children.forEach((child, index) => {
      const t = (clock.elapsedTime * 0.22 + delay + index / 2) % 1;
      const p = curve.getPointAt(t);
      child.position.set(p.x, p.y + 0.06, p.z);
    });
  });

  if (!conduit || !stripe) return null;
  return (
    <group>
      <mesh geometry={conduit} material={MAT.conduit} castShadow receiveShadow />
      <mesh geometry={stripe} material={lamp} />
      {collars.map((collar, index) => (
        <group key={index} position={collar.p} quaternion={collar.quaternion}>
          <mesh material={MAT.gunmetal} castShadow>
            <cylinderGeometry args={[0.068, 0.068, 0.085, 18]} />
          </mesh>
          <mesh material={MAT.silver}>
            <torusGeometry args={[0.066, 0.007, 8, 20]} />
          </mesh>
        </group>
      ))}
      <group ref={beads}>
        {[0, 1].map((index) => (
          <mesh key={index} material={lamp}>
            <sphereGeometry args={[0.036, 14, 12]} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function HarnessModule({
  module,
  hovered,
  selected,
  active,
  onHover,
  onSelect,
}: {
  module: StudioModule;
  hovered: boolean;
  selected: boolean;
  active: boolean;
  onHover: (id: ModuleId | null) => void;
  onSelect: (id: ModuleId | null) => void;
}) {
  const group = useRef<THREE.Group>(null);
  const focus = useRef<THREE.Mesh>(null);
  const layout = LAYOUT[module.id];
  const isLoop = module.id === "loop";
  const lift = hovered || selected || active ? 0.06 : 0;
  const acc = useMemo(() => accentMaterials(module.accent), [module.accent]);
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
      group.current.position.y = THREE.MathUtils.damp(group.current.position.y, lift, 8, delta);
    }
    if (focus.current) {
      const mat = focus.current.material as THREE.MeshBasicMaterial;
      mat.opacity = THREE.MathUtils.damp(mat.opacity, hovered || selected || active ? 0.85 : 0, 8, delta);
    }
  });

  return (
    <group position={module.position}>
      <mesh
        ref={focus}
        position={[0, -0.523, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={focusMat}
      >
        <ringGeometry args={[layout.radius + 0.02, layout.radius + 0.05, 110, 1]} />
      </mesh>
      {isLoop ? <LoopOrbit /> : null}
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
          onSelect(module.id);
        }}
      >
        <group rotation={[0, Math.PI / 4, 0]}>
          <ModuleBody id={module.id} accent={module.accent} active={active} />
        </group>
        <Html
          position={[0, layout.labelY, 0]}
          center
          zIndexRange={[12, 0]}
          style={{ pointerEvents: "none" }}
        >
          <div
            className={`module-label${selected || active ? " active" : ""}`}
            data-active={active ? "true" : "false"}
            data-module={module.id}
            style={{ "--accent": module.accent, "--glow": acc.pale.getStyle() } as CSSProperties}
          >
            {module.title}
          </div>
        </Html>
      </group>
    </group>
  );
}

function CameraRig({ selected }: { selected: ModuleId | null }) {
  const { camera } = useThree();
  const controls = useThree((state) => state.controls) as OrbitControlsImpl | null;
  const goal = useMemo(() => new THREE.Vector3(), []);
  const animating = useRef(true);
  const module = MODULES.find((item) => item.id === selected);

  useEffect(() => {
    animating.current = true;
  }, [selected]);

  useFrame((_, delta) => {
    if (!animating.current) return;

    if (module) {
      goal.set(module.position[0] * SCENE_SCALE, 0.1, module.position[2] * SCENE_SCALE);
    } else {
      goal.set(0, 0, 0);
    }

    if (controls) {
      controls.target.lerp(goal, 1 - Math.exp(-3.4 * delta));
      controls.update();
    }

    if (camera instanceof THREE.OrthographicCamera) {
      const nextZoom = module ? SELECTED_ZOOM : DEFAULT_ZOOM;
      camera.zoom = THREE.MathUtils.damp(camera.zoom, nextZoom, 3.4, delta);
      camera.updateProjectionMatrix();
    }

    const zoomDone =
      !(camera instanceof THREE.OrthographicCamera) ||
      Math.abs(camera.zoom - (module ? SELECTED_ZOOM : DEFAULT_ZOOM)) < 0.4;
    const targetDone = !controls || controls.target.distanceTo(goal) < 0.03;
    if (zoomDone && targetDone) {
      animating.current = false;
    }
  });

  return null;
}
