import { ContactShadows, Environment, Html, Lightformer, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type CSSProperties } from "react";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import { ModuleIcon } from "./icons.tsx";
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

const SCENE_SCALE = 1.42;
const DEFAULT_ZOOM = 64;
const SELECTED_ZOOM = 70;
const SKY_COLOR = "#6c91c8";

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
  const fromRadius = from === "loop" ? 1.3 : 1.0;
  const toRadius = to === "loop" ? 1.3 : 1.0;
  const p0 = a.clone().add(dir.clone().multiplyScalar(fromRadius));
  const p1 = b.clone().sub(dir.clone().multiplyScalar(toRadius));
  p0.y = -0.1;
  p1.y = -0.1;
  const mid = p0.clone().lerp(p1, 0.5);
  mid.y = 0.08;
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
    return new THREE.TubeGeometry(curve, 40, 0.066, 16, false);
  }, [curve]);
  const core = useMemo(() => {
    if (!curve) return null;
    return new THREE.TubeGeometry(curve, 40, 0.03, 12, false);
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
            <sphereGeometry args={[0.082, 16, 16]} />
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
  const glow = useRef<THREE.Mesh>(null);
  const light = useRef<THREE.PointLight>(null);
  const lift = hovered || selected || active ? 0.16 : 0;
  const isLoop = module.id === "loop";
  const radius = isLoop ? 1.3 : 1.0;
  const glowTexture = useMemo(() => getGlowTexture(module.accent), [module.accent]);

  useFrame((_, delta) => {
    if (!group.current) return;
    group.current.position.y = THREE.MathUtils.damp(
      group.current.position.y,
      lift,
      8,
      delta,
    );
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
      light.current.intensity = THREE.MathUtils.damp(
        light.current.intensity,
        glowOn ? 3.2 : 1.1,
        8,
        delta,
      );
    }
  });

  return (
    <group position={module.position}>
      <OcclusionPad radius={radius} />
      <mesh ref={glow} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.498, 0]}>
        <circleGeometry args={[radius + 1.05, 48]} />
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
        position={[0, -0.16, 0]}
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
        {isLoop ? <LoopBody /> : <SatelliteBody radius={radius} accent={module.accent} />}
        <group position={[0, isLoop ? 1.24 : 0.58, 0]} scale={isLoop ? 1.15 : 1.28}>
          <ModuleIcon id={module.id} />
        </group>
        <Html
          position={[0, isLoop ? 1.78 : 1.2, 0]}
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

function Crease({ radius, y }: { radius: number; y: number }) {
  const geometry = useMemo(() => hexGeometry(radius, 0.018), [radius]);
  return (
    <mesh geometry={geometry} position={[0, y, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <meshBasicMaterial color="#5c7899" transparent opacity={0.2} depthWrite={false} />
    </mesh>
  );
}

function SatelliteBody({ radius, accent }: { radius: number; accent: string }) {
  const base = useMemo(() => hexGeometry(radius + 0.07, 0.22), [radius]);
  const rim = useMemo(() => hexGeometry(radius + 0.035, 0.05), [radius]);
  const top = useMemo(() => hexGeometry(radius - 0.01, 0.26), [radius]);
  const plate = useMemo(() => hexGeometry(0.5, 0.022), []);
  const colors = useMemo(() => {
    const acc = new THREE.Color(accent);
    return {
      accent: acc,
      base: acc.clone().lerp(new THREE.Color("#1b2942"), 0.56),
      plate: acc.clone().lerp(new THREE.Color("#ffffff"), 0.72),
      lamp: acc.clone().lerp(new THREE.Color("#ffffff"), 0.22),
    };
  }, [accent]);
  const screwAt = radius * 0.68;
  const lampAngles = useMemo(
    () => [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3],
    [],
  );

  return (
    <group>
      <Crease radius={radius + 0.04} y={0.1} />
      {/* 深色阳极金属底座 */}
      <mesh
        geometry={base}
        position={[0, -0.15, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        castShadow
        receiveShadow
      >
        <meshPhysicalMaterial
          color={colors.base}
          metalness={0.86}
          roughness={0.28}
          clearcoat={0.35}
          clearcoatRoughness={0.3}
          envMapIntensity={1.3}
        />
      </mesh>
      {/* 发光色带 */}
      <mesh
        geometry={rim}
        position={[0, 0.13, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        castShadow
      >
        <meshStandardMaterial
          color={colors.accent}
          emissive={colors.accent}
          emissiveIntensity={1.15}
          roughness={0.28}
          metalness={0.15}
        />
      </mesh>
      {/* 陶瓷顶板 */}
      <mesh
        geometry={top}
        position={[0, 0.21, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        castShadow
        receiveShadow
      >
        <meshPhysicalMaterial
          color="#fbfdff"
          roughness={0.16}
          metalness={0.02}
          clearcoat={1}
          clearcoatRoughness={0.06}
          envMapIntensity={0.65}
        />
      </mesh>
      {/* 玻璃嵌入面板 */}
      <mesh
        geometry={plate}
        position={[0, 0.49, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <meshPhysicalMaterial
          color={colors.plate}
          roughness={0.1}
          metalness={0.04}
          clearcoat={1}
          clearcoatRoughness={0.04}
          envMapIntensity={0.9}
          emissive={colors.accent}
          emissiveIntensity={0.1}
        />
      </mesh>
      {/* 侧面状态灯 */}
      {lampAngles.map((angle) => (
        <mesh
          key={angle}
          position={[
            Math.cos(angle) * radius * 0.98,
            0.0,
            Math.sin(angle) * radius * 0.98,
          ]}
          rotation={[0, -angle, 0]}
        >
          <boxGeometry args={[0.16, 0.09, 0.06]} />
          <meshStandardMaterial
            color={colors.lamp}
            emissive={colors.accent}
            emissiveIntensity={2}
            roughness={0.25}
            toneMapped={false}
          />
        </mesh>
      ))}
      {[
        [screwAt, screwAt],
        [screwAt, -screwAt],
        [-screwAt, screwAt],
        [-screwAt, -screwAt],
      ].map(([x, z]) => (
        <Screw key={`${x}-${z}`} x={x} z={z} y={0.55} />
      ))}
    </group>
  );
}

function LoopBody() {
  const ceramic = useMemo(() => hexGeometry(1.3, 0.42, 8), []);
  const metal = useMemo(() => hexGeometry(1.4, 0.2, 8), []);
  const well = useMemo(() => hexGeometry(1.08, 0.06, 8), []);
  const glass = useMemo(() => hexGeometry(0.94, 0.4, 8), []);
  const underGlow = useRef<THREE.Mesh>(null);
  const halo = useRef<THREE.Mesh>(null);
  const breath = useRef<THREE.PointLight>(null);
  const glassMat = useRef<THREE.MeshPhysicalMaterial>(null);

  useFrame(({ clock }) => {
    const wave = 0.5 + Math.sin(clock.elapsedTime * 1.7) * 0.5;
    if (underGlow.current) {
      const material = underGlow.current.material as THREE.MeshStandardMaterial;
      material.emissiveIntensity = 0.7 + wave * 0.55;
      material.opacity = 0.42 + wave * 0.12;
    }
    if (halo.current) {
      const material = halo.current.material as THREE.MeshBasicMaterial;
      material.opacity = 0.22 + wave * 0.28;
      const scale = 1 + wave * 0.08;
      halo.current.scale.set(scale, scale, scale);
    }
    if (breath.current) {
      breath.current.intensity = 0.7 + wave * 0.7;
    }
    if (glassMat.current) {
      glassMat.current.emissiveIntensity = 0.18 + wave * 0.22;
    }
  });

  return (
    <group>
      <mesh
        geometry={metal}
        position={[0, -0.07, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        castShadow
        receiveShadow
      >
        <meshPhysicalMaterial
          color="#32486a"
          metalness={0.86}
          roughness={0.22}
          clearcoat={0.55}
          clearcoatRoughness={0.12}
          envMapIntensity={1.45}
        />
      </mesh>
      <Crease radius={1.32} y={0.12} />
      <mesh
        geometry={ceramic}
        position={[0, 0.16, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        castShadow
        receiveShadow
      >
        <meshPhysicalMaterial
          color="#fbfcfe"
          roughness={0.16}
          metalness={0.02}
          clearcoat={1}
          clearcoatRoughness={0.07}
          envMapIntensity={0.6}
        />
      </mesh>
      <mesh
        geometry={well}
        position={[0, 0.66, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <meshStandardMaterial color="#132c55" roughness={0.35} metalness={0.2} />
      </mesh>
      <mesh
        ref={underGlow}
        geometry={well}
        position={[0, 0.74, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <meshStandardMaterial
          color="#1a4f9c"
          emissive="#2f6fbf"
          emissiveIntensity={0.85}
          transparent
          opacity={0.48}
          roughness={0.28}
        />
      </mesh>
      <mesh
        ref={halo}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.02, 0]}
      >
        <ringGeometry args={[1.42, 1.78, 48]} />
        <meshBasicMaterial
          color="#4aa6ff"
          transparent
          opacity={0.34}
          depthWrite={false}
        />
      </mesh>
      <mesh
        geometry={glass}
        position={[0, 0.76, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={2}
      >
        <meshPhysicalMaterial
          ref={glassMat}
          color="#062a6b"
          roughness={0.02}
          metalness={0}
          transparent
          opacity={0.28}
          depthWrite={false}
          clearcoat={1}
          clearcoatRoughness={0.015}
          envMapIntensity={2.2}
          emissive="#0d3d8a"
          emissiveIntensity={0.08}
        />
      </mesh>
      <pointLight
        ref={breath}
        position={[0, 0.92, 0]}
        color="#3d78c4"
        intensity={0.9}
        distance={3.2}
      />
      {[
        [0.78, 0.78],
        [0.78, -0.78],
        [-0.78, 0.78],
        [-0.78, -0.78],
      ].map(([x, z]) => (
        <Screw key={`${x}-${z}`} x={x} z={z} y={0.68} />
      ))}
    </group>
  );
}

function Screw({ x, y, z }: { x: number; y: number; z: number }) {
  return (
    <group position={[x, y, z]}>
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
