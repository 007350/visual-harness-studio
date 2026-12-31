import { ContactShadows, Environment, Html, Lightformer, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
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

export function StudioScene(props: SceneProps) {
  const visibleModules = MODULES.filter((module) =>
    props.visible.includes(module.id),
  );

  return (
    <Canvas
      orthographic
      shadows
      camera={{ position: [7.4, 8.2, 7.4], zoom: DEFAULT_ZOOM, near: 0.1, far: 80 }}
      gl={{
        antialias: true,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.05,
      }}
      onPointerMissed={() => props.onSelect(null)}
      style={{ width: "100%", height: "100%" }}
    >
      <color attach="background" args={["#f4f7fb"]} />
      <ambientLight intensity={0.78} />
      <directionalLight
        castShadow
        position={[6.2, 11.5, 4.6]}
        intensity={1.15}
        color="#ffffff"
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-bias={-0.00012}
        shadow-radius={6}
        shadow-camera-near={1}
        shadow-camera-far={28}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={10}
        shadow-camera-bottom={-10}
      />
      <directionalLight position={[-6.4, 4.8, -3.6]} intensity={0.85} color="#e7f1fb" />
      <directionalLight position={[0.4, 2.6, 6.4]} intensity={0.55} color="#ffffff" />
      <directionalLight position={[5.5, 1.8, -4.2]} intensity={0.4} color="#f4f8fc" />
      <hemisphereLight args={["#ffffff", "#e4edf5", 0.62]} />
      <Environment resolution={256} environmentIntensity={1.05}>
        <Lightformer intensity={3.2} position={[0, 7, 1]} scale={[10, 10, 1]} />
        <Lightformer
          intensity={1.6}
          position={[6, 2.4, 3]}
          scale={[5, 7, 1]}
          color="#dcecff"
        />
        <Lightformer
          intensity={1.1}
          position={[-5.5, 1.6, -3]}
          scale={[5, 5, 1]}
          color="#ffffff"
        />
        <Lightformer
          intensity={0.7}
          position={[0, -2, 4]}
          scale={[8, 3, 1]}
          color="#c5d8ea"
        />
      </Environment>
      <group scale={SCENE_SCALE}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.53, 0]} receiveShadow>
          <planeGeometry args={[22, 22]} />
          <meshStandardMaterial color="#f7f9fc" roughness={1} metalness={0} />
        </mesh>
        <ContactShadows
          position={[0, -0.515, 0]}
          opacity={0.2}
          scale={16}
          blur={3.4}
          far={3.2}
          color="#8aa0b4"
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
  p0.y = -0.14;
  p1.y = -0.14;
  const mid = p0.clone().lerp(p1, 0.5);
  mid.y = 0.04;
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
  const curve = useMemo(() => pipeCurve(from, to), [from, to]);
  const shell = useMemo(() => {
    if (!curve) return null;
    return new THREE.TubeGeometry(curve, 40, 0.052, 14, false);
  }, [curve]);
  const core = useMemo(() => {
    if (!curve) return null;
    return new THREE.TubeGeometry(curve, 40, 0.022, 10, false);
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
          color="#f3f7fa"
          metalness={0.84}
          roughness={0.18}
          clearcoat={0.7}
          clearcoatRoughness={0.08}
          envMapIntensity={1.5}
        />
      </mesh>
      <mesh geometry={core}>
        <meshStandardMaterial
          color="#4eb0ff"
          emissive="#2f8fff"
          emissiveIntensity={1.8}
          roughness={0.2}
        />
      </mesh>
      <group ref={beads}>
        {[0, 1, 2].map((index) => (
          <mesh key={index}>
            <sphereGeometry args={[0.078, 16, 16]} />
            <meshStandardMaterial
              color="#d7f1ff"
              emissive="#3aa0ff"
              emissiveIntensity={3.2}
              roughness={0.12}
            />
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
  const glow = useRef<THREE.Mesh>(null);
  const light = useRef<THREE.PointLight>(null);
  const lift = hovered || selected || active ? 0.16 : 0;
  const isLoop = module.id === "loop";
  const radius = isLoop ? 1.3 : 1.0;

  useFrame((_, delta) => {
    if (!group.current) return;
    group.current.position.y = THREE.MathUtils.damp(
      group.current.position.y,
      lift,
      8,
      delta,
    );
    const glowOn = hovered || selected || active ? 1 : 0;
    if (glow.current) {
      const material = glow.current.material as THREE.MeshBasicMaterial;
      material.opacity = THREE.MathUtils.damp(
        material.opacity,
        glowOn * 0.55,
        8,
        delta,
      );
    }
    if (light.current) {
      light.current.intensity = THREE.MathUtils.damp(
        light.current.intensity,
        glowOn * 2.4,
        8,
        delta,
      );
    }
  });

  return (
    <group position={module.position}>
      <OcclusionPad radius={radius} />
      <mesh ref={glow} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.5, 0]}>
        <circleGeometry args={[radius + 0.32, 36]} />
        <meshBasicMaterial
          color="#6eb4ff"
          transparent
          opacity={0}
          depthWrite={false}
        />
      </mesh>
      <pointLight
        ref={light}
        position={[0, -0.18, 0]}
        color="#7eb6ff"
        intensity={0}
        distance={3.4}
      />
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
        {isLoop ? <LoopBody /> : <SatelliteBody radius={radius} />}
        <group position={[0, isLoop ? 1.24 : 0.48, 0]} scale={isLoop ? 1.15 : 1.28}>
          <ModuleIcon id={module.id} />
        </group>
        <Html
          position={[0, isLoop ? 1.78 : 1.16, 0]}
          center
          zIndexRange={[12, 0]}
          style={{ pointerEvents: "none" }}
        >
          <div
            className={`module-label${selected || active ? " active" : ""}`}
            data-active={active ? "true" : "false"}
            data-module={module.id}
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
      <meshBasicMaterial color="#9aafc0" transparent opacity={0.1} depthWrite={false} />
    </mesh>
  );
}

function Crease({ radius, y }: { radius: number; y: number }) {
  const geometry = useMemo(() => hexGeometry(radius, 0.018), [radius]);
  return (
    <mesh geometry={geometry} position={[0, y, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <meshBasicMaterial color="#8ea0b0" transparent opacity={0.16} depthWrite={false} />
    </mesh>
  );
}

function SatelliteBody({ radius }: { radius: number }) {
  const ceramic = useMemo(() => hexGeometry(radius, 0.32), [radius]);
  const metal = useMemo(() => hexGeometry(radius + 0.05, 0.18), [radius]);
  const screwAt = radius * 0.62;

  return (
    <group>
      <Crease radius={radius + 0.02} y={0.08} />
      <mesh
        geometry={metal}
        position={[0, -0.09, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        castShadow
        receiveShadow
      >
        <meshPhysicalMaterial
          color="#f4f8fb"
          metalness={0.82}
          roughness={0.18}
          clearcoat={0.75}
          clearcoatRoughness={0.08}
          envMapIntensity={1.55}
        />
      </mesh>
      <mesh
        geometry={ceramic}
        position={[0, 0.1, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        castShadow
        receiveShadow
      >
        <meshPhysicalMaterial
          color="#fbfcfe"
          roughness={0.18}
          metalness={0.02}
          clearcoat={1}
          clearcoatRoughness={0.08}
          envMapIntensity={0.55}
        />
      </mesh>
      {[
        [screwAt, screwAt],
        [screwAt, -screwAt],
        [-screwAt, screwAt],
        [-screwAt, -screwAt],
      ].map(([x, z]) => (
        <Screw key={`${x}-${z}`} x={x} z={z} y={0.46} />
      ))}
      <mesh position={[radius * 0.94, 0.11, 0]}>
        <boxGeometry args={[0.1, 0.12, 0.32]} />
        <meshPhysicalMaterial
          color="#e0bc4a"
          metalness={1}
          roughness={0.12}
          envMapIntensity={1.3}
        />
      </mesh>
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
          color="#f4f8fb"
          metalness={0.82}
          roughness={0.16}
          clearcoat={0.78}
          clearcoatRoughness={0.07}
          envMapIntensity={1.6}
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
          envMapIntensity={0.55}
        />
      </mesh>
      <mesh
        geometry={well}
        position={[0, 0.66, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <meshStandardMaterial color="#16325c" roughness={0.35} metalness={0.2} />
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
        <cylinderGeometry args={[0.052, 0.052, 0.034, 18]} />
        <meshPhysicalMaterial
          color="#e4ebf1"
          metalness={1}
          roughness={0.08}
          envMapIntensity={1.8}
        />
      </mesh>
      <mesh position={[0, 0.02, 0]}>
        <boxGeometry args={[0.066, 0.008, 0.012]} />
        <meshStandardMaterial color="#4a5662" metalness={0.85} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0.02, 0]} rotation={[0, Math.PI / 2, 0]}>
        <boxGeometry args={[0.066, 0.008, 0.012]} />
        <meshStandardMaterial color="#4a5662" metalness={0.85} roughness={0.28} />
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
