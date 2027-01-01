import { ContactShadows, Environment, Html, Lightformer, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type CSSProperties } from "react";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import { ModuleIcon, createLoopGeometry, createWrenchGeometry } from "./icons.tsx";
import {
  MODULES,
  PIPE_LINKS,
  type ModuleId,
  type StudioModule,
} from "./modules.ts";

type SceneProps = {
  visible: ModuleId[];
  selected: ModuleId | null;
  hovered: ModuleId | null;
  loopActive: boolean;
  onHover: (id: ModuleId | null) => void;
  onSelect: (id: ModuleId | null) => void;
};

type BodyProps = { accent: string; active?: boolean };

const SCENE_SCALE = 1.42;
const DEFAULT_ZOOM = 64;
const SELECTED_ZOOM = 70;
const SKY_COLOR = "#6c91c8";

type ModuleLayout = {
  radius: number;
  iconY: number;
  labelY: number;
  phase: number;
};

const LAYOUT: Record<ModuleId, ModuleLayout> = {
  loop: { radius: 1.22, iconY: 1.5, labelY: 1.64, phase: 0 },
  context: { radius: 0.9, iconY: 0.94, labelY: 1.48, phase: 1.1 },
  model: { radius: 0.9, iconY: 0.76, labelY: 1.3, phase: 2.3 },
  permission: { radius: 0.96, iconY: 1.06, labelY: 1.6, phase: 3.4 },
  tools: { radius: 0.9, iconY: 0.96, labelY: 1.5, phase: 4.5 },
  session: { radius: 0.9, iconY: 0.78, labelY: 1.22, phase: 5.6 },
  orchestration: { radius: 0.92, iconY: 0.98, labelY: 1.52, phase: 6.7 },
  host: { radius: 0.9, iconY: 1.12, labelY: 1.66, phase: 7.8 },
};

const CERAMIC = {
  color: "#f7fbff",
  roughness: 0.17,
  metalness: 0.02,
  clearcoat: 1,
  clearcoatRoughness: 0.07,
  envMapIntensity: 0.8,
};
const STEEL = {
  color: "#d5e0eb",
  metalness: 0.96,
  roughness: 0.2,
  envMapIntensity: 1.65,
};
const BRASS = {
  color: "#e2b257",
  metalness: 1,
  roughness: 0.22,
  envMapIntensity: 1.5,
};
const DARK = {
  metalness: 0.86,
  roughness: 0.3,
  clearcoat: 0.4,
  clearcoatRoughness: 0.25,
  envMapIntensity: 1.3,
};

function usePalette(accent: string) {
  return useMemo(() => {
    const a = new THREE.Color(accent);
    return {
      accentColor: a,
      base: a.clone().lerp(new THREE.Color("#1b2942"), 0.56),
      dark: a.clone().lerp(new THREE.Color("#16233a"), 0.73),
      deep: a.clone().lerp(new THREE.Color("#111b2e"), 0.86),
      soft: a.clone().lerp(new THREE.Color("#ffffff"), 0.55),
      pale: a.clone().lerp(new THREE.Color("#ffffff"), 0.82),
      lamp: a.clone().lerp(new THREE.Color("#ffffff"), 0.2),
    };
  }, [accent]);
}

export function StudioScene(props: SceneProps) {
  const visibleModules = MODULES.filter((module) =>
    props.visible.includes(module.id),
  );
  const floorTexture = useFloorTexture();

  return (
    <Canvas
      orthographic
      shadows
      camera={{ position: [7.4, 8.2, 7.4], zoom: DEFAULT_ZOOM, near: 0.1, far: 80 }}
      gl={{
        antialias: true,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.02,
      }}
      onPointerMissed={() => props.onSelect(null)}
      style={{ width: "100%", height: "100%" }}
    >
      <color attach="background" args={[SKY_COLOR]} />
      <ambientLight intensity={0.5} />
      <directionalLight
        castShadow
        position={[6.2, 11.5, 4.6]}
        intensity={1.35}
        color="#ffffff"
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-bias={-0.00012}
        shadow-radius={6}
        shadow-camera-near={1}
        shadow-camera-far={60}
        shadow-camera-left={-22}
        shadow-camera-right={22}
        shadow-camera-top={22}
        shadow-camera-bottom={-22}
      />
      <directionalLight position={[-6.4, 4.8, -3.6]} intensity={0.9} color="#cfe2ff" />
      <directionalLight position={[0.4, 2.6, 6.4]} intensity={0.5} color="#ffffff" />
      <directionalLight position={[5.5, 1.8, -4.2]} intensity={0.45} color="#d8e8ff" />
      <hemisphereLight args={["#ffffff", "#a9c2e2", 0.55]} />
      <Environment resolution={256} environmentIntensity={1.08}>
        <Lightformer intensity={3.4} position={[0, 7, 1]} scale={[10, 10, 1]} />
        <Lightformer
          intensity={1.8}
          position={[6, 2.4, 3]}
          scale={[5, 7, 1]}
          color="#cfe4ff"
        />
        <Lightformer
          intensity={1.3}
          position={[-5.5, 1.6, -3]}
          scale={[5, 5, 1]}
          color="#ffffff"
        />
        <Lightformer
          intensity={0.85}
          position={[0, -2, 4]}
          scale={[8, 3, 1]}
          color="#8fb3e0"
        />
        <Lightformer
          intensity={1.1}
          position={[-4, 3, 5]}
          scale={[4, 4, 1]}
          color="#bfd9ff"
        />
      </Environment>
      <group scale={SCENE_SCALE}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.53, 0]}>
          <planeGeometry args={[80, 80]} />
          <meshBasicMaterial map={floorTexture ?? undefined} color={floorTexture ? "#ffffff" : SKY_COLOR} />
        </mesh>
        <FloorDecor />
        <SceneMotes />
        <ContactShadows
          position={[0, -0.515, 0]}
          opacity={0.24}
          scale={22}
          blur={3.2}
          far={3.4}
          color="#4c6d9c"
        />
        <Html position={[0, -8, 0]}>{null}</Html>
        {PIPE_LINKS.filter(
          ([from, to]) =>
            props.visible.includes(from) && props.visible.includes(to),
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
      <CameraRig selected={props.selected} />
      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        enablePan
        minZoom={34}
        maxZoom={140}
        maxPolarAngle={Math.PI / 2.15}
      />
    </Canvas>
  );
}

function useFloorTexture() {
  return useMemo(() => {
    const size = 512;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d");
    if (!context) return null;
    const gradient = context.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.015,
      size / 2,
      size / 2,
      size * 0.5,
    );
    gradient.addColorStop(0, "#eef5fe");
    gradient.addColorStop(0.06, "#dbe9fb");
    gradient.addColorStop(0.12, "#b9d3f1");
    gradient.addColorStop(0.18, "#91b5e2");
    gradient.addColorStop(0.26, "#78a0d4");
    gradient.addColorStop(0.4, "#6c91c8");
    gradient.addColorStop(1, "#6c91c8");
    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }, []);
}

function FloorDecor() {
  const ticks = useMemo(
    () => Array.from({ length: 36 }, (_, i) => (i * Math.PI * 2) / 36),
    [],
  );
  return (
    <group position={[0, -0.508, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <mesh>
        <ringGeometry args={[2.66, 2.7, 96]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.55} depthWrite={false} />
      </mesh>
      <mesh>
        <ringGeometry args={[5.28, 5.31, 128]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.4} depthWrite={false} />
      </mesh>
      <mesh>
        <ringGeometry args={[6.15, 6.18, 128]} />
        <meshBasicMaterial color="#3f6cae" transparent opacity={0.22} depthWrite={false} />
      </mesh>
      {ticks.map((angle) => (
        <mesh
          key={angle}
          position={[Math.cos(angle) * 5.72, Math.sin(angle) * 5.72, 0]}
          rotation={[0, 0, angle]}
        >
          <planeGeometry args={[0.2, 0.028]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.4} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

function SceneMotes() {
  const count = 52;
  const texture = useMemo(() => getGlowTexture("#e6f2ff"), []);
  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    return geo;
  }, [count]);
  const seeds = useMemo(
    () =>
      Array.from({ length: count }, () => ({
        angle: Math.random() * Math.PI * 2,
        radius: 1.2 + Math.random() * 4.8,
        y: Math.random() * 3.1,
        speed: 0.045 + Math.random() * 0.055,
        phase: Math.random() * Math.PI * 2,
        sway: 0.05 + Math.random() * 0.12,
      })),
    [count],
  );

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const attr = geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < count; i += 1) {
      const seed = seeds[i];
      const y = ((seed.y + t * seed.speed) % 3.2) - 0.42;
      const angle = seed.angle + Math.sin(t * 0.18 + seed.phase) * 0.2;
      const radius = seed.radius + Math.sin(t * 0.35 + seed.phase) * seed.sway;
      attr.setXYZ(i, Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    }
    attr.needsUpdate = true;
  });

  return (
    <points geometry={geometry} position={[0, 0, 0]}>
      <pointsMaterial
        map={texture ?? undefined}
        color="#ffffff"
        size={0.2}
        transparent
        opacity={0.55}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        sizeAttenuation
      />
    </points>
  );
}

function LoopOrbit() {
  const group = useRef<THREE.Group>(null);
  const arcs = useMemo(
    () => [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3],
    [],
  );
  useFrame(({ clock }) => {
    if (group.current) group.current.rotation.y = clock.elapsedTime * 0.16;
  });
  return (
    <group ref={group} position={[0, -0.47, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      {arcs.map((start) => (
        <mesh key={start} rotation={[0, 0, start]}>
          <ringGeometry args={[1.96, 2.02, 48, 1, 0, Math.PI * 0.42]} />
          <meshBasicMaterial color="#5aa5f5" transparent opacity={0.6} depthWrite={false} />
        </mesh>
      ))}
      {arcs.map((start) => (
        <mesh key={`inner-${start}`} rotation={[0, 0, -start - 0.6]}>
          <ringGeometry args={[2.12, 2.15, 48, 1, 0, Math.PI * 0.22]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.55} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

function pipeCurve(from: ModuleId, to: ModuleId) {
  const start = MODULES.find((module) => module.id === from);
  const end = MODULES.find((module) => module.id === to);
  if (!start || !end) return null;
  const a = new THREE.Vector3(...start.position);
  const b = new THREE.Vector3(...end.position);
  const dir = b.clone().sub(a).setY(0).normalize();
  const fromRadius = LAYOUT[from].radius;
  const toRadius = LAYOUT[to].radius;
  const p0 = a.clone().add(dir.clone().multiplyScalar(fromRadius));
  const p1 = b.clone().sub(dir.clone().multiplyScalar(toRadius));
  p0.y = -0.34;
  p1.y = -0.34;
  const mid = p0.clone().lerp(p1, 0.5);
  mid.y = -0.24;
  return new THREE.QuadraticBezierCurve3(p0, mid, p1);
}

function Pipe({
  from,
  to,
  delay,
}: {
  from: ModuleId;
  to: ModuleId;
  delay: number;
}) {
  const accent = MODULES.find((module) => module.id === from)?.accent ?? "#2f7fe0";
  const colors = useMemo(() => {
    const base = new THREE.Color(accent);
    return {
      shell: base.clone().lerp(new THREE.Color("#ffffff"), 0.7),
      core: base.clone(),
      bead: base.clone().lerp(new THREE.Color("#ffffff"), 0.45),
    };
  }, [accent]);
  const curve = useMemo(() => pipeCurve(from, to), [from, to]);
  const shell = useMemo(() => {
    if (!curve) return null;
    return new THREE.TubeGeometry(curve, 40, 0.062, 16, false);
  }, [curve]);
  const core = useMemo(() => {
    if (!curve) return null;
    return new THREE.TubeGeometry(curve, 40, 0.028, 12, false);
  }, [curve]);
  const beads = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (!beads.current || !curve) return;
    beads.current.children.forEach((child, index) => {
      const t = (clock.elapsedTime * 0.28 + delay + index / 3) % 1;
      child.position.copy(curve.getPointAt(t));
    });
  });

  if (!shell || !core) return null;
  return (
    <group>
      <mesh geometry={shell} castShadow>
        <meshPhysicalMaterial
          color={colors.shell}
          metalness={0.72}
          roughness={0.2}
          clearcoat={0.7}
          clearcoatRoughness={0.08}
          envMapIntensity={1.45}
        />
      </mesh>
      <mesh geometry={core}>
        <meshStandardMaterial
          color={colors.core}
          emissive={colors.core}
          emissiveIntensity={1.5}
          roughness={0.22}
          toneMapped={false}
        />
      </mesh>
      <group ref={beads}>
        {[0, 1, 2].map((index) => (
          <mesh key={index}>
            <sphereGeometry args={[0.078, 16, 16]} />
            <meshStandardMaterial
              color={colors.bead}
              emissive={colors.core}
              emissiveIntensity={2.8}
              roughness={0.12}
              toneMapped={false}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}

const glowTextureCache = new Map<string, THREE.CanvasTexture>();

function getGlowTexture(hex: string) {
  const cached = glowTextureCache.get(hex);
  if (cached) return cached;
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) return null;
  const value = hex.replace("#", "");
  const full =
    value.length === 3
      ? value
          .split("")
          .map((part) => part + part)
          .join("")
      : value;
  const rgb = `${parseInt(full.slice(0, 2), 16)}, ${parseInt(full.slice(2, 4), 16)}, ${parseInt(full.slice(4, 6), 16)}`;
  const gradient = context.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.04,
    size / 2,
    size / 2,
    size * 0.5,
  );
  gradient.addColorStop(0, `rgba(${rgb}, 0.75)`);
  gradient.addColorStop(0.42, `rgba(${rgb}, 0.3)`);
  gradient.addColorStop(1, `rgba(${rgb}, 0)`);
  context.fillStyle = gradient;
  context.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  glowTextureCache.set(hex, texture);
  return texture;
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
  const icon = useRef<THREE.Group>(null);
  const glow = useRef<THREE.Mesh>(null);
  const light = useRef<THREE.PointLight>(null);
  const layout = LAYOUT[module.id];
  const isLoop = module.id === "loop";
  const lift = hovered || selected || active ? 0.12 : 0;
  const glowTexture = useMemo(() => getGlowTexture(module.accent), [module.accent]);

  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime;
    if (!group.current) return;
    group.current.position.y = THREE.MathUtils.damp(
      group.current.position.y,
      lift,
      8,
      delta,
    );
    if (icon.current) {
      icon.current.position.y = layout.iconY + Math.sin(t * 1.05 + layout.phase) * 0.035;
      icon.current.rotation.y = Math.sin(t * 0.5 + layout.phase) * 0.16;
    }
    const glowOn = hovered || selected || active;
    if (glow.current) {
      const material = glow.current.material as THREE.MeshBasicMaterial;
      material.opacity = THREE.MathUtils.damp(
        material.opacity,
        glowOn ? 1 : 0.72,
        8,
        delta,
      );
      const scale = THREE.MathUtils.damp(
        glow.current.scale.x,
        glowOn ? 1.22 : 1,
        8,
        delta,
      );
      glow.current.scale.set(scale, scale, scale);
    }
    if (light.current) {
      const target = (glowOn ? 3.2 : 1.15) + Math.sin(t * 1.1 + layout.phase) * 0.18;
      light.current.intensity = THREE.MathUtils.damp(
        light.current.intensity,
        target,
        8,
        delta,
      );
    }
  });

  return (
    <group position={module.position}>
      <OcclusionPad radius={layout.radius} />
      <mesh ref={glow} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.498, 0]}>
        <circleGeometry args={[layout.radius + 1.0, 48]} />
        <meshBasicMaterial
          map={glowTexture ?? undefined}
          color={glowTexture ? "#ffffff" : module.accent}
          transparent
          opacity={0.6}
          depthWrite={false}
        />
      </mesh>
      <pointLight
        ref={light}
        position={[0, 0.02, 0]}
        color={module.accent}
        intensity={1.1}
        distance={3.6}
      />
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
        <ModuleBody id={module.id} accent={module.accent} active={active} />
        {isLoop ? null : (
          <group ref={icon} position={[0, layout.iconY, 0]} scale={1.22}>
            <ModuleIcon id={module.id} />
          </group>
        )}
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
            style={{ "--accent": module.accent } as CSSProperties}
          >
            {module.title}
          </div>
        </Html>
      </group>
    </group>
  );
}

function OcclusionPad({ radius }: { radius: number }) {
  const geometry = useMemo(() => hexGeometry(radius + 0.16, 0.02), [radius]);
  return (
    <mesh
      geometry={geometry}
      position={[0, -0.5, 0]}
      rotation={[-Math.PI / 2, 0, 0]}
    >
      <meshBasicMaterial color="#6f8db3" transparent opacity={0.12} depthWrite={false} />
    </mesh>
  );
}

function ModuleBody({ id, accent, active }: { id: ModuleId; accent: string; active: boolean }) {
  if (id === "loop") return <LoopBody active={active} />;
  if (id === "model") return <ModelBody accent={accent} />;
  if (id === "context") return <ContextBody accent={accent} />;
  if (id === "session") return <SessionBody accent={accent} />;
  if (id === "tools") return <ToolsBody accent={accent} />;
  if (id === "permission") return <PermissionBody accent={accent} />;
  if (id === "orchestration") return <OrchestrationBody accent={accent} />;
  return <HostBody accent={accent} />;
}

/* ------------------------------------------------------------------ */
/* Loop: 悬浮的蓝宝石玻璃核心                                           */
/* ------------------------------------------------------------------ */

function LoopBody({ active }: { active: boolean }) {
  const p = usePalette("#2f7fe0");
  const core = useRef<THREE.Group>(null);
  const helix = useRef<THREE.Group>(null);
  const orbitA = useRef<THREE.Group>(null);
  const orbitB = useRef<THREE.Group>(null);
  const underGlow = useRef<THREE.Mesh>(null);
  const breath = useRef<THREE.PointLight>(null);
  const glassMat = useRef<THREE.MeshPhysicalMaterial>(null);
  const gem = useMemo(() => {
    const points = [
      new THREE.Vector2(0.3, -0.42),
      new THREE.Vector2(0.84, -0.24),
      new THREE.Vector2(0.95, -0.04),
      new THREE.Vector2(0.95, 0.06),
      new THREE.Vector2(0.74, 0.26),
      new THREE.Vector2(0.46, 0.37),
      new THREE.Vector2(0.3, 0.42),
    ];
    return new THREE.LatheGeometry(points, 8);
  }, []);
  const helixGeo = useMemo(() => createLoopGeometry(), []);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const wave = 0.5 + Math.sin(t * 1.5) * 0.5;
    const boost = active ? 0.35 : 0;
    if (core.current) {
      core.current.position.y = 0.52 + Math.sin(t * 0.85) * 0.05;
      core.current.rotation.y = t * 0.14;
    }
    if (helix.current) {
      helix.current.rotation.y = -t * 0.5;
      helix.current.position.y = Math.sin(t * 1.3) * 0.025;
    }
    if (orbitA.current) orbitA.current.rotation.y = t * 0.42;
    if (orbitB.current) orbitB.current.rotation.y = -t * 0.26;
    if (underGlow.current) {
      const material = underGlow.current.material as THREE.MeshStandardMaterial;
      material.emissiveIntensity = 0.75 + wave * 0.55 + boost * 0.5;
      material.opacity = 0.46 + wave * 0.14;
    }
    if (breath.current) {
      breath.current.intensity = 0.9 + wave * 0.75 + boost * 0.6;
    }
    if (glassMat.current) {
      glassMat.current.emissiveIntensity = 0.3 + wave * 0.2 + boost * 0.15;
    }
  });

  return (
    <group>
      {/* 底座平台 */}
      <mesh position={[0, -0.42, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.22, 1.29, 0.14, 48]} />
        <meshPhysicalMaterial color={p.deep} {...DARK} />
      </mesh>
      <mesh position={[0, -0.35, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.02, 1.05, 64]} />
        <meshBasicMaterial color={p.accentColor} transparent opacity={0.55} depthWrite={false} />
      </mesh>
      <mesh position={[0, -0.31, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.02, 1.08, 0.09, 48]} />
        <meshPhysicalMaterial {...CERAMIC} />
      </mesh>
      <mesh position={[0, -0.245, 0]}>
        <cylinderGeometry args={[0.84, 0.88, 0.04, 40]} />
        <meshStandardMaterial color="#0d1e3d" roughness={0.4} metalness={0.35} />
      </mesh>
      <mesh
        ref={underGlow}
        position={[0, -0.22, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <ringGeometry args={[0.3, 0.8, 48]} />
        <meshStandardMaterial
          color="#2360b8"
          emissive="#3f8fff"
          emissiveIntensity={0.9}
          transparent
          opacity={0.55}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      {/* 悬浮发射柱 */}
      {[0, 1, 2, 3].map((i) => {
        const angle = Math.PI / 4 + (i * Math.PI) / 2;
        return (
          <group
            key={angle}
            position={[Math.cos(angle) * 0.94, 0, Math.sin(angle) * 0.94]}
          >
            <mesh position={[0, -0.17, 0]} castShadow>
              <cylinderGeometry args={[0.075, 0.1, 0.18, 16]} />
              <meshPhysicalMaterial color={p.dark} {...DARK} />
            </mesh>
            <mesh position={[0, -0.055, 0]}>
              <cylinderGeometry args={[0.046, 0.056, 0.05, 16]} />
              <meshStandardMaterial
                color={p.lamp}
                emissive={p.accentColor}
                emissiveIntensity={2}
                toneMapped={false}
              />
            </mesh>
          </group>
        );
      })}
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
        const angle = (i * Math.PI) / 4;
        return (
          <Screw
            key={angle}
            x={Math.cos(angle) * 1.11}
            y={-0.33}
            z={Math.sin(angle) * 1.11}
            scale={0.62}
          />
        );
      })}
      {/* 轨道环 */}
      <group ref={orbitA} position={[0, 0.52, 0]}>
        <group rotation={[0.34, 0, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.98, 0.018, 8, 96]} />
            <meshBasicMaterial color="#8ac8ff" transparent opacity={0.72} depthWrite={false} />
          </mesh>
          <mesh position={[0.98, 0, 0]}>
            <sphereGeometry args={[0.05, 14, 14]} />
            <meshStandardMaterial
              color="#d6ecff"
              emissive="#62b3ff"
              emissiveIntensity={2.2}
              toneMapped={false}
            />
          </mesh>
        </group>
      </group>
      <group ref={orbitB} position={[0, 0.52, 0]}>
        <group rotation={[-0.52, 0, 0.25]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[1.12, 0.013, 8, 96]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={0.5} depthWrite={false} />
          </mesh>
          <mesh position={[-1.12, 0, 0]}>
            <sphereGeometry args={[0.038, 12, 12]} />
            <meshStandardMaterial
              color="#ffffff"
              emissive="#9fd2ff"
              emissiveIntensity={1.8}
              toneMapped={false}
            />
          </mesh>
        </group>
      </group>
      {/* 悬浮核心 */}
      <group ref={core} position={[0, 0.52, 0]}>
        <mesh geometry={gem} rotation={[0, Math.PI / 8, 0]} renderOrder={3}>
          <meshPhysicalMaterial
            ref={glassMat}
            color="#0c44b4"
            emissive="#1248b8"
            emissiveIntensity={0.32}
            roughness={0.035}
            metalness={0.08}
            clearcoat={1}
            clearcoatRoughness={0.02}
            envMapIntensity={2.6}
            transparent
            opacity={0.6}
            depthWrite={false}
            flatShading
            ior={1.77}
          />
        </mesh>
        <mesh position={[0, 0.423, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={4}>
          <circleGeometry args={[0.3, 8]} />
          <meshPhysicalMaterial
            color="#9cc8ff"
            roughness={0.04}
            metalness={0.08}
            clearcoat={1}
            transparent
            opacity={0.6}
            depthWrite={false}
            envMapIntensity={2.4}
            flatShading
          />
        </mesh>
        <mesh position={[0, -0.423, 0]} rotation={[Math.PI / 2, 0, 0]} renderOrder={4}>
          <circleGeometry args={[0.3, 8]} />
          <meshPhysicalMaterial
            color="#6fa6f2"
            roughness={0.06}
            metalness={0.08}
            clearcoat={1}
            transparent
            opacity={0.55}
            depthWrite={false}
            envMapIntensity={2.2}
            flatShading
          />
        </mesh>
        <group ref={helix} position={[0, 0.0, 0]}>
          <mesh geometry={helixGeo} scale={1.5}>
            <meshStandardMaterial
              color="#d9f1ff"
              emissive="#8fd4ff"
              emissiveIntensity={2.4}
              roughness={0.18}
              toneMapped={false}
            />
          </mesh>
        </group>
        <mesh>
          <sphereGeometry args={[0.17, 24, 24]} />
          <meshStandardMaterial
            color="#8ec8ff"
            emissive="#4aa0ff"
            emissiveIntensity={1.7}
            transparent
            opacity={0.55}
            roughness={0.2}
            toneMapped={false}
          />
        </mesh>
      </group>
      <pointLight
        ref={breath}
        position={[0, 0.55, 0]}
        color="#5db2ff"
        intensity={1.1}
        distance={5}
      />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Model: 带金属针脚的精密处理器                                        */
/* ------------------------------------------------------------------ */

const PIN_OFFSETS = [-0.56, -0.4, -0.24, -0.08, 0.08, 0.24, 0.4, 0.56];

function ModelBody({ accent }: BodyProps) {
  const p = usePalette(accent);
  const circuit = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (!circuit.current) return;
    const t = clock.elapsedTime;
    circuit.current.children.forEach((child, index) => {
      const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 1.1 + Math.sin(t * 1.5 + index * 0.7) * 0.5;
    });
  });

  return (
    <group>
      {/* 插座基底 */}
      <mesh position={[0, -0.44, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.64, 0.1, 1.64]} />
        <meshPhysicalMaterial color={p.deep} {...DARK} />
      </mesh>
      <mesh position={[0, -0.384, 0]} receiveShadow>
        <boxGeometry args={[1.38, 0.02, 1.38]} />
        <meshStandardMaterial color="#0c1322" roughness={0.5} metalness={0.4} />
      </mesh>
      {/* 四角固定耳 */}
      {[
        [-0.77, -0.77],
        [-0.77, 0.77],
        [0.77, -0.77],
        [0.77, 0.77],
      ].map(([x, z]) => (
        <group key={`${x}-${z}`} position={[x, -0.36, z]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.07, 0.08, 0.06, 16]} />
            <meshPhysicalMaterial {...STEEL} />
          </mesh>
          <Screw x={0} y={0.03} z={0} scale={0.6} />
        </group>
      ))}
      {/* 金属针脚（四边鸥翼脚） */}
      {[0, 1, 2, 3].map((side) => (
        <group key={side} rotation={[0, (side * Math.PI) / 2, 0]}>
          {PIN_OFFSETS.map((offset) => (
            <group key={offset} position={[0, 0, offset]}>
              <mesh position={[0.715, -0.155, 0]} castShadow>
                <boxGeometry args={[0.13, 0.028, 0.032]} />
                <meshPhysicalMaterial {...BRASS} />
              </mesh>
              <mesh position={[0.778, -0.268, 0]} castShadow>
                <boxGeometry args={[0.03, 0.23, 0.03]} />
                <meshPhysicalMaterial {...BRASS} />
              </mesh>
            </group>
          ))}
        </group>
      ))}
      {/* 基板 */}
      <mesh position={[0, -0.12, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.34, 0.08, 1.34]} />
        <meshPhysicalMaterial
          color={p.base}
          metalness={0.5}
          roughness={0.24}
          clearcoat={0.85}
          clearcoatRoughness={0.1}
          envMapIntensity={1.15}
        />
      </mesh>
      <mesh position={[0, -0.077, 0.675]}>
        <boxGeometry args={[0.92, 0.012, 0.014]} />
        <meshStandardMaterial
          color={p.accentColor}
          emissive={p.accentColor}
          emissiveIntensity={1.1}
          toneMapped={false}
        />
      </mesh>
      {/* 中介层 */}
      <mesh position={[0, -0.055, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.0, 0.05, 1.0]} />
        <meshPhysicalMaterial
          color="#dfe8f2"
          metalness={0.55}
          roughness={0.22}
          clearcoat={0.7}
          clearcoatRoughness={0.12}
          envMapIntensity={1.15}
        />
      </mesh>
      {/* 裸片 */}
      <mesh position={[0, 0.015, 0]} castShadow>
        <boxGeometry args={[0.52, 0.09, 0.52]} />
        <meshPhysicalMaterial
          color="#151126"
          metalness={0.35}
          roughness={0.1}
          clearcoat={1}
          clearcoatRoughness={0.04}
          envMapIntensity={1.6}
        />
      </mesh>
      {/* 芯片表面发光电路 */}
      <group ref={circuit} position={[0, 0.062, 0]}>
        {[-0.1, 0.1].map((z) => (
          <mesh key={`h${z}`} position={[0, 0, z]}>
            <boxGeometry args={[0.36, 0.008, 0.022]} />
            <meshStandardMaterial
              color={p.accentColor}
              emissive={p.accentColor}
              emissiveIntensity={1.2}
              toneMapped={false}
            />
          </mesh>
        ))}
        {[-0.09, 0.09].map((x) => (
          <mesh key={`v${x}`} position={[x, 0, 0]}>
            <boxGeometry args={[0.022, 0.008, 0.3]} />
            <meshStandardMaterial
              color={p.accentColor}
              emissive={p.accentColor}
              emissiveIntensity={1.2}
              toneMapped={false}
            />
          </mesh>
        ))}
        {[
          [-0.18, -0.18],
          [0.18, -0.18],
          [-0.18, 0.18],
          [0.18, 0.18],
        ].map(([x, z]) => (
          <mesh key={`${x}-${z}`} position={[x, 0, z]}>
            <boxGeometry args={[0.06, 0.008, 0.06]} />
            <meshStandardMaterial
              color={p.lamp}
              emissive={p.accentColor}
              emissiveIntensity={1.2}
              toneMapped={false}
            />
          </mesh>
        ))}
      </group>
      {/* 金属压框 */}
      {[
        [0, 0.385, 0.9, 0.085],
        [0, -0.385, 0.9, 0.085],
        [0.385, 0, 0.085, 0.68],
        [-0.385, 0, 0.085, 0.68],
      ].map(([x, z, w, d]) => (
        <mesh key={`${x}-${z}`} position={[x, 0.0, z]} castShadow>
          <boxGeometry args={[w, 0.045, d]} />
          <meshPhysicalMaterial {...STEEL} />
        </mesh>
      ))}
      {/* 贴片元件 */}
      {[
        [-0.26, 0.465],
        [0.26, 0.465],
        [-0.26, -0.465],
        [0.26, -0.465],
        [0.465, -0.2],
        [0.465, 0.2],
        [-0.465, -0.2],
        [-0.465, 0.2],
      ].map(([x, z]) => (
        <mesh key={`${x}-${z}`} position={[x, -0.018, z]}>
          <boxGeometry args={[Math.abs(x) === 0.465 ? 0.035 : 0.09, 0.03, Math.abs(x) === 0.465 ? 0.09 : 0.035]} />
          <meshStandardMaterial color="#c9b48a" roughness={0.5} metalness={0.2} />
        </mesh>
      ))}
      {/* 四角螺丝 */}
      {[
        [0.6, 0.6],
        [0.6, -0.6],
        [-0.6, 0.6],
        [-0.6, -0.6],
      ].map(([x, z]) => (
        <Screw key={`${x}-${z}`} x={x} y={-0.076} z={z} scale={0.55} />
      ))}
      {/* 状态灯 */}
      {[-0.08, 0, 0.08].map((x) => (
        <mesh key={x} position={[x, -0.072, 0.618]}>
          <boxGeometry args={[0.035, 0.012, 0.022]} />
          <meshStandardMaterial
            color={p.lamp}
            emissive={p.accentColor}
            emissiveIntensity={1.8}
            toneMapped={false}
          />
        </mesh>
      ))}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Context: 多层半透明玻璃薄片                                          */
/* ------------------------------------------------------------------ */

function ContextBody({ accent }: BodyProps) {
  const p = usePalette(accent);
  const sheetGeom = useMemo(() => roundedPlateGeometry(1.14, 0.84, 0.14, 0.024, 0.016), []);
  const sheetRimGeom = useMemo(
    () => roundedFrameGeometry(1.14, 0.84, 0.14, 0.018, 0.03, 0.004),
    [],
  );
  const baseGeom = useMemo(() => roundedPlateGeometry(1.58, 1.2, 0.18, 0.055, 0.02), []);
  const layers = useRef<Array<THREE.Group | null>>([]);
  const layerSpecs = useMemo(
    () => [
      { y: -0.29, rot: 0.1, x: -0.03, z: 0.015, glass: "#a9e9f8", opacity: 0.26 },
      { y: -0.125, rot: -0.07, x: 0.035, z: -0.02, glass: "#7ddef2", opacity: 0.32 },
      { y: 0.04, rot: 0.055, x: -0.025, z: 0.025, glass: "#a9e9f8", opacity: 0.28 },
      { y: 0.195, rot: -0.085, x: 0.03, z: -0.01, glass: "#64d2ec", opacity: 0.34 },
    ],
    [],
  );

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    layers.current.forEach((layer, i) => {
      if (!layer) return;
      const spec = layerSpecs[i];
      layer.position.y = spec.y + Math.sin(t * 0.9 + i * 0.85) * 0.02;
      layer.rotation.y = spec.rot + Math.sin(t * 0.45 + i * 0.7) * 0.04;
    });
  });

  return (
    <group>
      <mesh
        geometry={baseGeom}
        position={[0, -0.468, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        castShadow
        receiveShadow
      >
        <meshPhysicalMaterial color={p.dark} {...DARK} />
      </mesh>
      <mesh position={[0, -0.39, 0.585]}>
        <boxGeometry args={[0.62, 0.016, 0.03]} />
        <meshStandardMaterial
          color={p.accentColor}
          emissive={p.accentColor}
          emissiveIntensity={1.4}
          toneMapped={false}
        />
      </mesh>
      {/* 四根导柱 */}
      {[
        [-0.66, -0.46],
        [-0.66, 0.46],
        [0.66, -0.46],
        [0.66, 0.46],
      ].map(([x, z]) => (
        <group key={`${x}-${z}`} position={[x, 0, z]}>
          <mesh position={[0, -0.02, 0]} castShadow>
            <cylinderGeometry args={[0.026, 0.026, 0.74, 12]} />
            <meshPhysicalMaterial {...STEEL} />
          </mesh>
          <mesh position={[0, -0.365, 0]}>
            <cylinderGeometry args={[0.055, 0.062, 0.06, 16]} />
            <meshPhysicalMaterial color={p.dark} {...DARK} />
          </mesh>
          <mesh position={[0, 0.345, 0]}>
            <cylinderGeometry args={[0.048, 0.055, 0.05, 16]} />
            <meshPhysicalMaterial color={p.dark} {...DARK} />
          </mesh>
          <mesh position={[0, 0.335, 0]}>
            <cylinderGeometry args={[0.032, 0.032, 0.022, 16]} />
            <meshStandardMaterial
              color={p.accentColor}
              emissive={p.accentColor}
              emissiveIntensity={1.5}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}
      {/* 玻璃薄片 */}
      {layerSpecs.map((spec, i) => (
        <group key={i} position={[spec.x, spec.y, spec.z]}>
          <group
            ref={(node) => {
              layers.current[i] = node;
            }}
          >
            <group rotation={[-Math.PI / 2, 0, 0]}>
              <mesh geometry={sheetGeom} renderOrder={2} castShadow>
                <meshPhysicalMaterial
                  color={spec.glass}
                  roughness={0.04}
                  metalness={0.02}
                  transparent
                  opacity={spec.opacity}
                  depthWrite={false}
                  clearcoat={1}
                  clearcoatRoughness={0.03}
                  envMapIntensity={2.1}
                  emissive={p.accentColor}
                  emissiveIntensity={0.1}
                  side={THREE.DoubleSide}
                />
              </mesh>
              <mesh geometry={sheetRimGeom} position={[0, 0, -0.004]} renderOrder={3}>
                <meshPhysicalMaterial
                  color="#dbf5ff"
                  roughness={0.08}
                  metalness={0.05}
                  transparent
                  opacity={0.62}
                  depthWrite={false}
                  clearcoat={1}
                  clearcoatRoughness={0.04}
                  emissive={p.accentColor}
                  emissiveIntensity={0.45}
                />
              </mesh>
              <mesh position={[0, 0.312, 0.022]}>
                <boxGeometry args={[0.58, 0.02, 0.008]} />
                <meshBasicMaterial color={p.lamp} toneMapped={false} />
              </mesh>
              <mesh position={[-0.32, -0.22, 0.022]}>
                <boxGeometry args={[0.2, 0.018, 0.008]} />
                <meshBasicMaterial color="#ffffff" transparent opacity={0.75} toneMapped={false} />
              </mesh>
              <mesh position={[0.38, 0.22, 0.022]}>
                <boxGeometry args={[0.05, 0.05, 0.008]} />
                <meshBasicMaterial color={p.accentColor} toneMapped={false} />
              </mesh>
            </group>
          </group>
        </group>
      ))}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Session: 可抽取的存储卡匣                                            */
/* ------------------------------------------------------------------ */

function SessionBody({ accent }: BodyProps) {
  const p = usePalette(accent);
  const card = useRef<THREE.Group>(null);
  const led = useRef<THREE.MeshStandardMaterial>(null);
  const plateGeom = useMemo(() => roundedPlateGeometry(1.42, 1.14, 0.16, 0.05, 0.018), []);
  const cardGeom = useMemo(() => roundedPlateGeometry(0.9, 0.78, 0.1, 0.07, 0.02), []);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (card.current) {
      card.current.position.z = -0.1 + Math.sin(t * 0.8) * 0.024;
    }
    if (led.current) led.current.emissiveIntensity = 1.5 + Math.sin(t * 2.1) * 0.7;
  });

  return (
    <group>
      {/* 底板 */}
      <mesh
        geometry={plateGeom}
        position={[0, -0.468, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        castShadow
        receiveShadow
      >
        <meshPhysicalMaterial color={p.dark} {...DARK} />
      </mesh>
      {/* 读取舱 */}
      <mesh position={[0, -0.27, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.02, 0.32, 0.8]} />
        <meshPhysicalMaterial color={p.deep} {...DARK} />
      </mesh>
      <mesh position={[0, -0.1, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.06, 0.035, 0.84]} />
        <meshPhysicalMaterial {...CERAMIC} color="#f4f1f6" />
      </mesh>
      {/* 插槽 */}
      <mesh position={[0, -0.08, -0.07]}>
        <boxGeometry args={[0.94, 0.012, 0.26]} />
        <meshStandardMaterial color="#0a111d" roughness={0.55} metalness={0.35} />
      </mesh>
      {[-0.205, 0.065].map((z) => (
        <mesh key={z} position={[0, -0.08, z]}>
          <boxGeometry args={[0.96, 0.012, 0.024]} />
          <meshStandardMaterial
            color={p.lamp}
            emissive={p.accentColor}
            emissiveIntensity={1.3}
            toneMapped={false}
          />
        </mesh>
      ))}
      {/* 导轨 */}
      {[-0.485, 0.485].map((x) => (
        <mesh key={x} position={[x, -0.078, 0.2]} castShadow>
          <boxGeometry args={[0.05, 0.04, 0.48]} />
          <meshPhysicalMaterial color={p.base} metalness={0.8} roughness={0.3} clearcoat={0.4} clearcoatRoughness={0.2} />
        </mesh>
      ))}
      {/* 前面板 */}
      <mesh position={[0, -0.27, 0.405]} castShadow>
        <boxGeometry args={[0.94, 0.22, 0.03]} />
        <meshPhysicalMaterial color={p.base} metalness={0.82} roughness={0.3} clearcoat={0.4} clearcoatRoughness={0.2} envMapIntensity={1.2} />
      </mesh>
      {[-0.22, -0.27, -0.32].map((y) => (
        <mesh key={y} position={[-0.25, y, 0.424]}>
          <boxGeometry args={[0.26, 0.024, 0.014]} />
          <meshStandardMaterial color="#0c131f" roughness={0.6} metalness={0.3} />
        </mesh>
      ))}
      <mesh position={[0.2, -0.225, 0.426]}>
        <boxGeometry args={[0.3, 0.036, 0.02]} />
        <meshStandardMaterial
          ref={led}
          color={p.lamp}
          emissive={p.accentColor}
          emissiveIntensity={1.5}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0.4, -0.225, 0.426]}>
        <boxGeometry args={[0.06, 0.036, 0.02]} />
        <meshStandardMaterial color={p.soft} emissive={p.accentColor} emissiveIntensity={0.8} toneMapped={false} />
      </mesh>
      <mesh position={[0.34, -0.315, 0.43]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.048, 0.048, 0.035, 18]} />
        <meshPhysicalMaterial {...BRASS} />
      </mesh>
      {/* 顶盖螺丝 */}
      {[
        [0.46, 0.36],
        [0.46, -0.35],
        [-0.46, 0.36],
        [-0.46, -0.35],
      ].map(([x, z]) => (
        <Screw key={`${x}-${z}`} x={x} y={-0.081} z={z} scale={0.5} />
      ))}
      {/* 可抽取卡匣 */}
      <group ref={card} position={[0, -0.1, -0.1]} rotation={[-0.56, 0, 0]}>
        <mesh
          geometry={cardGeom}
          position={[0, -0.03, 0.2]}
          rotation={[-Math.PI / 2, 0, 0]}
          castShadow
          receiveShadow
        >
          <meshPhysicalMaterial
            color="#fbf7fa"
            roughness={0.22}
            metalness={0.03}
            clearcoat={0.9}
            clearcoatRoughness={0.08}
            envMapIntensity={0.9}
          />
        </mesh>
        {/* 标签 */}
        <mesh position={[-0.14, 0.063, 0.16]} castShadow>
          <boxGeometry args={[0.5, 0.012, 0.32]} />
          <meshPhysicalMaterial
            color={p.accentColor}
            roughness={0.3}
            metalness={0.1}
            clearcoat={0.8}
          />
        </mesh>
        <mesh position={[-0.15, 0.072, 0.11]}>
          <boxGeometry args={[0.34, 0.006, 0.028]} />
          <meshStandardMaterial color="#ffffff" roughness={0.4} />
        </mesh>
        <mesh position={[-0.21, 0.072, 0.19]}>
          <boxGeometry args={[0.2, 0.006, 0.022]} />
          <meshStandardMaterial color="#ffffff" roughness={0.4} />
        </mesh>
        <mesh position={[0.25, 0.064, 0.16]}>
          <boxGeometry args={[0.14, 0.014, 0.14]} />
          <meshStandardMaterial color="#25344a" roughness={0.35} metalness={0.3} />
        </mesh>
        {/* 防滑纹 */}
        {[0.42, 0.475, 0.53].map((z) => (
          <mesh key={z} position={[0, 0.071, z]} castShadow>
            <boxGeometry args={[0.64, 0.022, 0.028]} />
            <meshPhysicalMaterial color={p.base} metalness={0.6} roughness={0.3} clearcoat={0.5} />
          </mesh>
        ))}
        {/* 拉环 */}
        <mesh position={[0, 0.072, 0.735]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.105, 0.026, 12, 32]} />
          <meshPhysicalMaterial {...STEEL} />
        </mesh>
        <mesh position={[0, 0.064, 0.62]} castShadow>
          <boxGeometry args={[0.14, 0.03, 0.07]} />
          <meshPhysicalMaterial {...STEEL} />
        </mesh>
        {/* 金手指 */}
        {[-0.3, -0.18, -0.06, 0.06, 0.18, 0.3].map((x) => (
          <mesh key={x} position={[x, -0.044, -0.13]}>
            <boxGeometry args={[0.036, 0.014, 0.06]} />
            <meshPhysicalMaterial {...BRASS} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Tools: 微型机械工具舱                                               */
/* ------------------------------------------------------------------ */

function gearGeometry(radius: number, teeth: number, toothDepth: number, depth: number) {
  const shape = new THREE.Shape();
  const inner = radius - toothDepth;
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i += 1) {
    const a = i * step;
    const pts: Array<[number, number]> = [
      [a, inner],
      [a + step * 0.12, radius],
      [a + step * 0.38, radius],
      [a + step * 0.5, inner],
    ];
    pts.forEach(([ang, r], j) => {
      const x = Math.cos(ang) * r;
      const y = Math.sin(ang) * r;
      if (i === 0 && j === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    });
  }
  shape.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, radius * 0.3, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  return new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 3,
  });
}

function ToolsBody({ accent }: BodyProps) {
  const p = usePalette(accent);
  const wrench = useMemo(() => createWrenchGeometry(), []);
  const gear = useMemo(() => gearGeometry(0.205, 10, 0.05, 0.06), []);
  const gearRef = useRef<THREE.Group>(null);
  const armRef = useRef<THREE.Group>(null);
  const rimGlow = useRef<THREE.MeshStandardMaterial>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (gearRef.current) gearRef.current.rotation.y = t * 0.55;
    if (armRef.current) armRef.current.rotation.y = Math.sin(t * 0.55) * 0.42;
    if (rimGlow.current) rimGlow.current.emissiveIntensity = 1.1 + Math.sin(t * 1.3) * 0.5;
  });

  return (
    <group>
      {/* 工具舱底板 */}
      <mesh position={[0, -0.44, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.5, 0.1, 1.08]} />
        <meshPhysicalMaterial color={p.deep} {...DARK} />
      </mesh>
      <mesh position={[0, -0.386, 0]} receiveShadow>
        <boxGeometry args={[1.36, 0.02, 0.94]} />
        <meshPhysicalMaterial color={p.dark} metalness={0.55} roughness={0.45} />
      </mesh>
      {/* 围边 */}
      <mesh position={[0, -0.335, 0.505]} castShadow>
        <boxGeometry args={[1.5, 0.13, 0.07]} />
        <meshPhysicalMaterial color={p.base} metalness={0.82} roughness={0.28} clearcoat={0.45} envMapIntensity={1.25} />
      </mesh>
      <mesh position={[0, -0.335, -0.505]} castShadow>
        <boxGeometry args={[1.5, 0.13, 0.07]} />
        <meshPhysicalMaterial color={p.base} metalness={0.82} roughness={0.28} clearcoat={0.45} envMapIntensity={1.25} />
      </mesh>
      {[-0.715, 0.715].map((x) => (
        <mesh key={x} position={[x, -0.335, 0]} castShadow>
          <boxGeometry args={[0.07, 0.13, 1.08]} />
          <meshPhysicalMaterial color={p.base} metalness={0.82} roughness={0.28} clearcoat={0.45} envMapIntensity={1.25} />
        </mesh>
      ))}
      <mesh position={[0, -0.325, 0.543]}>
        <boxGeometry args={[0.66, 0.026, 0.012]} />
        <meshStandardMaterial
          ref={rimGlow}
          color={p.accentColor}
          emissive={p.accentColor}
          emissiveIntensity={1.1}
          toneMapped={false}
        />
      </mesh>
      {/* 分隔板 */}
      <mesh position={[0.2, -0.345, 0]} castShadow>
        <boxGeometry args={[0.03, 0.08, 0.9]} />
        <meshPhysicalMaterial color={p.dark} {...DARK} />
      </mesh>
      <mesh position={[0.46, -0.345, -0.24]} castShadow>
        <boxGeometry args={[0.46, 0.08, 0.03]} />
        <meshPhysicalMaterial color={p.dark} {...DARK} />
      </mesh>
      {/* 扳手 */}
      <group position={[-0.3, -0.374, 0.08]} rotation={[0, 0.55, 0]}>
        <mesh geometry={wrench} rotation={[-Math.PI / 2, 0, 0]} scale={1.32} castShadow>
          <meshPhysicalMaterial {...STEEL} />
        </mesh>
      </group>
      {/* 螺丝刀 */}
      <group position={[0.2, -0.35, -0.08]} rotation={[0, -0.5, 0]}>
        <mesh position={[-0.18, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.07, 0.07, 0.32, 20]} />
          <meshPhysicalMaterial
            color={p.soft}
            roughness={0.28}
            metalness={0.08}
            clearcoat={0.9}
            clearcoatRoughness={0.12}
            envMapIntensity={1.1}
          />
        </mesh>
        <mesh position={[0.0, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.04, 0.04, 0.07, 16]} />
          <meshPhysicalMaterial {...STEEL} />
        </mesh>
        <mesh position={[0.19, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.021, 0.021, 0.32, 12]} />
          <meshPhysicalMaterial {...STEEL} />
        </mesh>
        <mesh position={[0.375, 0, 0]} castShadow>
          <boxGeometry args={[0.06, 0.05, 0.014]} />
          <meshPhysicalMaterial {...STEEL} />
        </mesh>
      </group>
      {/* 齿轮 */}
      <group ref={gearRef} position={[0.46, -0.345, 0.24]}>
        <mesh geometry={gear} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.012, 0]} castShadow>
          <meshPhysicalMaterial color={p.base} metalness={0.88} roughness={0.26} clearcoat={0.4} envMapIntensity={1.4} />
        </mesh>
      </group>
      <mesh position={[0.46, -0.33, 0.24]}>
        <cylinderGeometry args={[0.055, 0.055, 0.12, 18]} />
        <meshPhysicalMaterial {...BRASS} />
      </mesh>
      {/* 六角螺母 */}
      {[
        [-0.42, 0.35],
        [0.0, 0.36],
      ].map(([x, z]) => (
        <group key={`${x}-${z}`} position={[x, -0.355, z]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.062, 0.062, 0.04, 6]} />
            <meshPhysicalMaterial {...BRASS} />
          </mesh>
          <mesh position={[0, 0.022, 0]}>
            <cylinderGeometry args={[0.03, 0.03, 0.006, 16]} />
            <meshStandardMaterial color="#1a2433" roughness={0.5} />
          </mesh>
        </group>
      ))}
      {/* 微型机械臂 */}
      <group position={[-0.5, -0.36, -0.32]}>
        <mesh position={[0, 0.02, 0]} castShadow>
          <cylinderGeometry args={[0.085, 0.1, 0.08, 16]} />
          <meshPhysicalMaterial color={p.dark} {...DARK} />
        </mesh>
        <group ref={armRef}>
          <mesh position={[0, 0.02, 0]}>
            <sphereGeometry args={[0.06, 16, 12]} />
            <meshPhysicalMaterial {...BRASS} />
          </mesh>
          <mesh position={[0.07, 0.135, 0]} rotation={[0, 0, -0.55]} castShadow>
            <cylinderGeometry args={[0.03, 0.036, 0.28, 12]} />
            <meshPhysicalMaterial color={p.base} metalness={0.8} roughness={0.28} clearcoat={0.5} />
          </mesh>
          <mesh position={[0.15, 0.25, 0]}>
            <sphereGeometry args={[0.052, 16, 12]} />
            <meshPhysicalMaterial {...STEEL} />
          </mesh>
          <mesh position={[0.26, 0.22, 0]} rotation={[0, 0, -1.86]} castShadow>
            <cylinderGeometry args={[0.024, 0.03, 0.23, 12]} />
            <meshPhysicalMaterial color={p.base} metalness={0.8} roughness={0.28} clearcoat={0.5} />
          </mesh>
          <mesh position={[0.37, 0.2, 0]}>
            <boxGeometry args={[0.055, 0.055, 0.1]} />
            <meshPhysicalMaterial {...BRASS} />
          </mesh>
          <mesh position={[0.415, 0.2, 0.04]} rotation={[0, 0.35, 0]}>
            <boxGeometry args={[0.11, 0.024, 0.02]} />
            <meshPhysicalMaterial {...STEEL} />
          </mesh>
          <mesh position={[0.415, 0.2, -0.04]} rotation={[0, -0.35, 0]}>
            <boxGeometry args={[0.11, 0.024, 0.02]} />
            <meshPhysicalMaterial {...STEEL} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Permission: 带有机械锁的安全舱                                       */
/* ------------------------------------------------------------------ */

function PermissionBody({ accent }: BodyProps) {
  const p = usePalette(accent);
  const wheel = useRef<THREE.Group>(null);
  const beacon = useRef<THREE.MeshStandardMaterial>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (wheel.current) wheel.current.rotation.z = Math.sin(t * 0.75) * 0.55;
    if (beacon.current) beacon.current.emissiveIntensity = 1.5 + Math.sin(t * 1.9) * 0.7;
  });

  const ribAngles = [
    Math.PI,
    Math.PI * 1.25,
    Math.PI * 1.5,
    Math.PI * 1.75,
    Math.PI * 2,
  ];

  return (
    <group>
      {/* 八角底座 */}
      <mesh position={[0, -0.42, 0]} rotation={[0, Math.PI / 8, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.0, 1.06, 0.14, 8]} />
        <meshPhysicalMaterial color={p.deep} {...DARK} />
      </mesh>
      <mesh position={[0, -0.352, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.84, 0.89, 48]} />
        <meshBasicMaterial color={p.accentColor} transparent opacity={0.45} depthWrite={false} />
      </mesh>
      {Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4 + Math.PI / 8).map((angle) => (
        <mesh
          key={angle}
          position={[Math.cos(angle) * 0.82, -0.349, Math.sin(angle) * 0.82]}
          rotation={[0, -angle, 0]}
        >
          <boxGeometry args={[0.17, 0.014, 0.06]} />
          <meshStandardMaterial
            color={p.accentColor}
            emissive={p.accentColor}
            emissiveIntensity={0.75}
            roughness={0.4}
          />
        </mesh>
      ))}
      {/* 陶瓷舱体 */}
      <mesh position={[0, -0.04, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.66, 0.7, 0.62, 32]} />
        <meshPhysicalMaterial
          color="#f3f7fb"
          roughness={0.2}
          metalness={0.04}
          clearcoat={1}
          clearcoatRoughness={0.08}
          envMapIntensity={0.85}
        />
      </mesh>
      {[-0.13, 0.12].map((y) => (
        <mesh key={y} position={[0, y, 0]} castShadow>
          <cylinderGeometry args={[0.715, 0.715, 0.055, 32]} />
          <meshPhysicalMaterial color={p.dark} {...DARK} />
        </mesh>
      ))}
      {/* 背部加强筋 */}
      {ribAngles.map((angle) => (
        <mesh
          key={angle}
          position={[Math.cos(angle) * 0.705, -0.04, Math.sin(angle) * 0.705]}
          rotation={[0, Math.PI / 2 - angle, 0]}
          castShadow
        >
          <boxGeometry args={[0.06, 0.42, 0.08]} />
          <meshPhysicalMaterial color={p.base} metalness={0.86} roughness={0.28} clearcoat={0.45} envMapIntensity={1.3} />
        </mesh>
      ))}
      {/* 顶盖 + 信标 */}
      <mesh position={[0, 0.3, 0]} castShadow>
        <cylinderGeometry args={[0.56, 0.64, 0.08, 32]} />
        <meshPhysicalMaterial color={p.base} metalness={0.86} roughness={0.26} clearcoat={0.5} envMapIntensity={1.35} />
      </mesh>
      <mesh position={[0, 0.355, 0]}>
        <cylinderGeometry args={[0.34, 0.42, 0.05, 24]} />
        <meshPhysicalMaterial {...STEEL} />
      </mesh>
      <mesh position={[0, 0.41, 0]}>
        <cylinderGeometry args={[0.075, 0.09, 0.07, 16]} />
        <meshPhysicalMaterial color={p.dark} {...DARK} />
      </mesh>
      <mesh position={[0, 0.475, 0]}>
        <cylinderGeometry args={[0.055, 0.065, 0.075, 16]} />
        <meshStandardMaterial
          ref={beacon}
          color={p.lamp}
          emissive={p.accentColor}
          emissiveIntensity={1.5}
          roughness={0.25}
          toneMapped={false}
        />
      </mesh>
      {/* 舱门 */}
      <mesh position={[0, -0.02, 0.67]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.49, 0.49, 0.11, 40]} />
        <meshPhysicalMaterial color={p.dark} metalness={0.86} roughness={0.26} clearcoat={0.5} clearcoatRoughness={0.2} envMapIntensity={1.4} />
      </mesh>
      <mesh position={[0, -0.02, 0.728]}>
        <torusGeometry args={[0.455, 0.028, 12, 48]} />
        <meshPhysicalMaterial {...STEEL} />
      </mesh>
      <mesh position={[0, -0.02, 0.73]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.38, 0.38, 0.03, 36]} />
        <meshPhysicalMaterial color="#c8d6e4" metalness={0.8} roughness={0.28} clearcoat={0.5} envMapIntensity={1.4} />
      </mesh>
      {/* 舱门螺栓 */}
      {Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4 + Math.PI / 8).map((angle) => (
        <mesh
          key={angle}
          position={[Math.cos(angle) * 0.42, -0.02 + Math.sin(angle) * 0.42, 0.742]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <cylinderGeometry args={[0.032, 0.032, 0.036, 6]} />
          <meshPhysicalMaterial {...BRASS} />
        </mesh>
      ))}
      {/* 机械锁轮 */}
      <group ref={wheel} position={[0, -0.02, 0.785]}>
        <mesh castShadow>
          <torusGeometry args={[0.225, 0.032, 12, 40]} />
          <meshPhysicalMaterial color="#e3b45c" metalness={1} roughness={0.2} envMapIntensity={1.6} />
        </mesh>
        {[0, Math.PI / 3, (Math.PI * 2) / 3].map((angle) => (
          <mesh key={angle} rotation={[0, 0, angle]}>
            <boxGeometry args={[0.43, 0.042, 0.032]} />
            <meshPhysicalMaterial color="#e3b45c" metalness={1} roughness={0.22} envMapIntensity={1.6} />
          </mesh>
        ))}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.075, 0.075, 0.06, 20]} />
          <meshPhysicalMaterial color="#b8893a" metalness={1} roughness={0.24} envMapIntensity={1.5} />
        </mesh>
      </group>
      {/* 门闩 */}
      {[-0.55, 0.55].map((x) => (
        <mesh key={x} position={[x, -0.02, 0.69]} castShadow>
          <boxGeometry args={[0.26, 0.07, 0.06]} />
          <meshPhysicalMaterial {...STEEL} />
        </mesh>
      ))}
      {/* 铰链 */}
      {[-0.16, 0.12].map((y) => (
        <mesh key={y} position={[-0.56, y, 0.675]} castShadow>
          <cylinderGeometry args={[0.048, 0.048, 0.16, 16]} />
          <meshPhysicalMaterial color={p.dark} {...DARK} />
        </mesh>
      ))}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Orchestration: 多个相互连接的微型核心                                */
/* ------------------------------------------------------------------ */

const ORBIT_ACCENTS = ["#10a3c4", "#7a5cf0", "#e9a11b", "#14a37a"];

function OrchestrationBody({ accent }: BodyProps) {
  const p = usePalette(accent);
  const spin = useRef<THREE.Group>(null);
  const sats = useRef<Array<THREE.Group | null>>([]);
  const centerMat = useRef<THREE.MeshStandardMaterial>(null);
  const satAngles = useMemo(
    () => [0.45, 0.45 + Math.PI / 2, 0.45 + Math.PI, 0.45 + Math.PI * 1.5],
    [],
  );

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (spin.current) spin.current.rotation.y = t * 0.26;
    sats.current.forEach((g, i) => {
      if (g) g.position.y = Math.sin(t * 1.15 + i * 1.5) * 0.04;
    });
    if (centerMat.current) centerMat.current.emissiveIntensity = 1.3 + Math.sin(t * 1.7) * 0.5;
  });

  return (
    <group>
      <mesh position={[0, -0.43, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.92, 0.98, 0.12, 40]} />
        <meshPhysicalMaterial color={p.deep} {...DARK} />
      </mesh>
      <mesh position={[0, -0.365, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.62, 0.65, 64]} />
        <meshBasicMaterial color={p.accentColor} transparent opacity={0.4} depthWrite={false} />
      </mesh>
      {[Math.PI / 4, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75].map((angle) => (
        <Screw
          key={angle}
          x={Math.cos(angle) * 0.84}
          y={-0.366}
          z={Math.sin(angle) * 0.84}
          scale={0.5}
        />
      ))}
      {[0, Math.PI / 2, Math.PI, Math.PI * 1.5].map((angle) => (
        <mesh
          key={angle}
          position={[Math.cos(angle) * 0.82, -0.358, Math.sin(angle) * 0.82]}
        >
          <cylinderGeometry args={[0.035, 0.035, 0.03, 12]} />
          <meshStandardMaterial
            color={p.lamp}
            emissive={p.accentColor}
            emissiveIntensity={1.8}
            toneMapped={false}
          />
        </mesh>
      ))}
      {/* 中央基座 */}
      <mesh position={[0, -0.27, 0]} castShadow>
        <cylinderGeometry args={[0.26, 0.34, 0.2, 28]} />
        <meshPhysicalMaterial color={p.base} metalness={0.86} roughness={0.28} clearcoat={0.45} envMapIntensity={1.3} />
      </mesh>
      <mesh position={[0, -0.165, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.23, 0.022, 10, 36]} />
        <meshPhysicalMaterial {...STEEL} />
      </mesh>
      <mesh position={[0, -0.06, 0]} castShadow>
        <cylinderGeometry args={[0.13, 0.17, 0.22, 20]} />
        <meshPhysicalMaterial color={p.dark} {...DARK} />
      </mesh>
      {/* 中央核心 */}
      <mesh position={[0, 0.17, 0]} castShadow>
        <sphereGeometry args={[0.19, 28, 22]} />
        <meshPhysicalMaterial {...CERAMIC} />
      </mesh>
      <mesh position={[0, 0.17, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.195, 0.03, 12, 40]} />
        <meshStandardMaterial
          ref={centerMat}
          color={p.lamp}
          emissive={p.accentColor}
          emissiveIntensity={1.3}
          roughness={0.25}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0, 0.37, 0]}>
        <cylinderGeometry args={[0.06, 0.075, 0.045, 16]} />
        <meshPhysicalMaterial {...BRASS} />
      </mesh>
      {/* 旋转的外围核心 */}
      <group ref={spin}>
        {satAngles.map((angle, i) => {
          const x = Math.cos(angle) * 0.64;
          const z = Math.sin(angle) * 0.64;
          const satAccent = ORBIT_ACCENTS[i];
          return (
            <group key={angle}>
              <group rotation={[0, -angle, 0]}>
                <mesh position={[0.33, 0.1, 0]} castShadow>
                  <boxGeometry args={[0.42, 0.035, 0.065]} />
                  <meshPhysicalMaterial color={p.dark} metalness={0.86} roughness={0.28} clearcoat={0.35} envMapIntensity={1.25} />
                </mesh>
                <mesh position={[0.33, 0.122, 0]}>
                  <boxGeometry args={[0.34, 0.012, 0.024]} />
                  <meshStandardMaterial
                    color={satAccent}
                    emissive={satAccent}
                    emissiveIntensity={1.3}
                    toneMapped={false}
                  />
                </mesh>
              </group>
              <group position={[x, 0, z]}>
                <group
                  ref={(node) => {
                    sats.current[i] = node;
                  }}
                >
                  <mesh position={[0, 0.12, 0]} castShadow>
                    <sphereGeometry args={[0.135, 24, 18]} />
                    <meshPhysicalMaterial {...CERAMIC} />
                  </mesh>
                  <mesh position={[0, 0.12, 0]} rotation={[Math.PI / 2, 0, 0]}>
                    <torusGeometry args={[0.138, 0.024, 10, 32]} />
                    <meshStandardMaterial
                      color={satAccent}
                      emissive={satAccent}
                      emissiveIntensity={1.4}
                      roughness={0.25}
                      toneMapped={false}
                    />
                  </mesh>
                  <mesh position={[0, 0.0, 0]}>
                    <cylinderGeometry args={[0.06, 0.075, 0.04, 16]} />
                    <meshPhysicalMaterial color={p.dark} metalness={0.85} roughness={0.28} />
                  </mesh>
                  <mesh position={[0, 0.245, 0]}>
                    <cylinderGeometry args={[0.045, 0.06, 0.035, 16]} />
                    <meshPhysicalMaterial {...BRASS} />
                  </mesh>
                </group>
              </group>
            </group>
          );
        })}
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Host: 微型终端控制台                                                */
/* ------------------------------------------------------------------ */

const TERMINAL_LINES = [
  { x: -0.24, y: 0.17, w: 0.34, color: "#9fd8ff" },
  { x: -0.22, y: 0.1, w: 0.38, color: "#c8e6ff" },
  { x: -0.29, y: 0.03, w: 0.24, color: "#7fc4ff" },
  { x: -0.2, y: -0.04, w: 0.42, color: "#9fd8ff" },
  { x: -0.33, y: -0.11, w: 0.16, color: "#6fb4f0" },
];

function HostBody({ accent }: BodyProps) {
  const p = usePalette(accent);
  const cursor = useRef<THREE.MeshBasicMaterial>(null);
  const screenGlow = useRef<THREE.PointLight>(null);
  const monitorGeom = useMemo(() => roundedPlateGeometry(1.18, 0.78, 0.12, 0.085, 0.025), []);
  const bezelGeom = useMemo(() => roundedFrameGeometry(1.1, 0.72, 0.1, 0.06, 0.025, 0.01), []);
  const screenGeom = useMemo(() => roundedPlateGeometry(0.94, 0.56, 0.08, 0.012, 0.008), []);
  const cableGeom = useMemo(() => {
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0.48, -0.18, -0.34),
      new THREE.Vector3(0.82, 0.03, -0.3),
      new THREE.Vector3(0.6, -0.4, -0.18),
    );
    return new THREE.TubeGeometry(curve, 28, 0.022, 8, false);
  }, []);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (cursor.current) cursor.current.opacity = Math.sin(t * 5.2) > -0.2 ? 1 : 0.12;
    if (screenGlow.current) screenGlow.current.intensity = 0.9 + Math.sin(t * 1.4) * 0.3;
  });

  const keyRows = [-0.14, -0.02];

  return (
    <group>
      {/* 桌台 */}
      <mesh position={[0, -0.45, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.45, 0.08, 1.02]} />
        <meshPhysicalMaterial color={p.deep} {...DARK} />
      </mesh>
      <mesh position={[0, -0.407, 0.44]}>
        <boxGeometry args={[1.1, 0.012, 0.03]} />
        <meshStandardMaterial
          color={p.accentColor}
          emissive={p.accentColor}
          emissiveIntensity={1.1}
          toneMapped={false}
        />
      </mesh>
      {/* 显示器支架 */}
      <mesh position={[0, -0.398, -0.27]}>
        <cylinderGeometry args={[0.21, 0.24, 0.045, 28]} />
        <meshPhysicalMaterial {...STEEL} />
      </mesh>
      <mesh position={[0, -0.29, -0.27]} castShadow>
        <cylinderGeometry args={[0.065, 0.08, 0.2, 20]} />
        <meshPhysicalMaterial color={p.dark} {...DARK} />
      </mesh>
      {/* 线缆 */}
      <mesh geometry={cableGeom} castShadow>
        <meshStandardMaterial color="#1b2635" roughness={0.62} metalness={0.15} />
      </mesh>
      {/* 显示器 */}
      <group position={[0, 0.24, -0.28]} rotation={[-0.1, 0, 0]}>
        <mesh geometry={monitorGeom} position={[0, 0, -0.05]} castShadow receiveShadow>
          <meshPhysicalMaterial color={p.dark} metalness={0.72} roughness={0.3} clearcoat={0.55} clearcoatRoughness={0.2} envMapIntensity={1.25} />
        </mesh>
        <mesh geometry={bezelGeom} position={[0, 0, 0.055]} castShadow>
          <meshPhysicalMaterial {...CERAMIC} />
        </mesh>
        <mesh geometry={screenGeom} position={[0, 0, 0.062]}>
          <meshPhysicalMaterial
            color="#0a1828"
            roughness={0.16}
            metalness={0.1}
            clearcoat={1}
            clearcoatRoughness={0.05}
            emissive="#143458"
            emissiveIntensity={0.6}
            envMapIntensity={1.4}
          />
        </mesh>
        {TERMINAL_LINES.map((line, i) => (
          <mesh key={i} position={[line.x, line.y, 0.086]}>
            <boxGeometry args={[line.w, 0.032, 0.004]} />
            <meshBasicMaterial color={line.color} transparent opacity={0.9} toneMapped={false} />
          </mesh>
        ))}
        <mesh position={[0.035, -0.11, 0.087]}>
          <boxGeometry args={[0.045, 0.038, 0.004]} />
          <meshBasicMaterial ref={cursor} color="#ffffff" transparent opacity={1} toneMapped={false} />
        </mesh>
        <pointLight ref={screenGlow} position={[0, -0.05, 0.5]} color="#9fd0ff" intensity={0.9} distance={2.2} />
        {[
          [-0.5, 0.31],
          [0.5, 0.31],
          [-0.5, -0.31],
          [0.5, -0.31],
        ].map(([x, y]) => (
          <mesh key={`${x}-${y}`} position={[x, y, 0.093]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.022, 0.022, 0.016, 12]} />
            <meshPhysicalMaterial {...STEEL} />
          </mesh>
        ))}
        {/* 机壳侧面散热槽 */}
        {[0.16, 0.11, 0.06, 0.01].map((y) => (
          <mesh key={y} position={[0.59, y, -0.02]}>
            <boxGeometry args={[0.02, 0.022, 0.18]} />
            <meshStandardMaterial color="#0a1320" roughness={0.6} metalness={0.3} />
          </mesh>
        ))}
      </group>
      {/* 键盘台 */}
      <group position={[0, -0.3, 0.24]} rotation={[0.26, 0, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1.16, 0.1, 0.48]} />
          <meshPhysicalMaterial color={p.base} metalness={0.8} roughness={0.3} clearcoat={0.45} clearcoatRoughness={0.2} envMapIntensity={1.25} />
        </mesh>
        {keyRows.map((z, row) =>
          Array.from({ length: 8 }, (_, col) => {
            const x = -0.49 + col * 0.14;
            return (
              <mesh key={`${row}-${col}`} position={[x, 0.068, z]} castShadow>
                <boxGeometry args={[0.105, 0.035, 0.09]} />
                {row === 1 && col === 7 ? (
                  <meshPhysicalMaterial
                    color={p.accentColor}
                    roughness={0.3}
                    metalness={0.1}
                    clearcoat={0.8}
                  />
                ) : (
                  <meshPhysicalMaterial {...CERAMIC} />
                )}
              </mesh>
            );
          }),
        )}
        {[-0.49, -0.35, 0.35, 0.49].map((x) => (
          <mesh key={x} position={[x, 0.068, 0.11]} castShadow>
            <boxGeometry args={[0.105, 0.035, 0.09]} />
            <meshPhysicalMaterial {...CERAMIC} />
          </mesh>
        ))}
        <mesh position={[0, 0.068, 0.11]} castShadow>
          <boxGeometry args={[0.56, 0.035, 0.09]} />
          <meshPhysicalMaterial {...CERAMIC} />
        </mesh>
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* 通用零件与几何                                                       */
/* ------------------------------------------------------------------ */

function Screw({ x, y, z, scale = 1 }: { x: number; y: number; z: number; scale?: number }) {
  return (
    <group position={[x, y, z]} scale={scale}>
      <mesh>
        <cylinderGeometry args={[0.048, 0.048, 0.032, 18]} />
        <meshPhysicalMaterial
          color="#d8e3ee"
          metalness={0.95}
          roughness={0.18}
          envMapIntensity={1.7}
        />
      </mesh>
      <mesh position={[0, 0.016, 0]}>
        <boxGeometry args={[0.05, 0.006, 0.009]} />
        <meshStandardMaterial color="#6c8096" metalness={0.8} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.016, 0]} rotation={[0, Math.PI / 2, 0]}>
        <boxGeometry args={[0.05, 0.006, 0.009]} />
        <meshStandardMaterial color="#6c8096" metalness={0.8} roughness={0.3} />
      </mesh>
    </group>
  );
}

function roundedRectPath(path: THREE.Path, w: number, h: number, r: number) {
  const x = -w / 2;
  const y = -h / 2;
  path.moveTo(x + r, y);
  path.lineTo(x + w - r, y);
  path.quadraticCurveTo(x + w, y, x + w, y + r);
  path.lineTo(x + w, y + h - r);
  path.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  path.lineTo(x + r, y + h);
  path.quadraticCurveTo(x, y + h, x, y + h - r);
  path.lineTo(x, y + r);
  path.quadraticCurveTo(x, y, x + r, y);
  path.closePath();
}

function roundedPlateGeometry(w: number, h: number, r: number, depth: number, bevel = 0.02) {
  const shape = new THREE.Shape();
  roundedRectPath(shape, w, h, r);
  return new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
    curveSegments: 10,
  });
}

function roundedFrameGeometry(
  w: number,
  h: number,
  r: number,
  border: number,
  depth: number,
  bevel = 0.01,
) {
  const shape = new THREE.Shape();
  roundedRectPath(shape, w, h, r);
  const hole = new THREE.Path();
  roundedRectPath(hole, w - border * 2, h - border * 2, Math.max(0.02, r - border * 0.6));
  shape.holes.push(hole);
  return new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 10,
  });
}

function hexGeometry(radius: number, depth: number, sides = 6) {
  const shape = new THREE.Shape();
  for (let i = 0; i < sides; i += 1) {
    const angle = (Math.PI * 2 * i) / sides - Math.PI / sides;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.078,
    bevelSize: 0.068,
    bevelSegments: 8,
    curveSegments: 8,
  });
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
      goal.set(
        module.position[0] * SCENE_SCALE,
        0.2,
        module.position[2] * SCENE_SCALE,
      );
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
