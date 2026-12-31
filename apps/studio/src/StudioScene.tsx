import { ContactShadows, Html, OrbitControls } from "@react-three/drei";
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
  onHover: (id: ModuleId | null) => void;
  onSelect: (id: ModuleId | null) => void;
};

export function StudioScene(props: SceneProps) {
  const visibleModules = MODULES.filter((module) =>
    props.visible.includes(module.id),
  );

  return (
    <Canvas
      orthographic
      shadows
      camera={{ position: [7.4, 8.2, 7.4], zoom: 68, near: 0.1, far: 80 }}
      gl={{ antialias: true }}
      onPointerMissed={() => props.onSelect(null)}
      style={{ width: "100%", height: "100%" }}
    >
      <color attach="background" args={["#f5f8fc"]} />
      <ambientLight intensity={0.72} />
      <directionalLight
        castShadow
        position={[5, 10, 4]}
        intensity={1.35}
        color="#ffffff"
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <directionalLight position={[-5, 4, -3]} intensity={0.35} color="#d9e8f7" />
      <hemisphereLight args={["#ffffff", "#d5e2ef", 0.45]} />
      <ContactShadows
        position={[0, -0.5, 0]}
        opacity={0.22}
        scale={14}
        blur={2.6}
        far={4}
      />
      <Html position={[0, -8, 0]}>{null}</Html>
      {PIPE_LINKS.filter(
        ([from, to]) =>
          props.visible.includes(from) && props.visible.includes(to),
      ).map(([from, to]) => (
        <Pipe key={`${from}-${to}`} from={from} to={to} />
      ))}
      {visibleModules.map((module) => (
        <HarnessModule
          key={`module-${module.id}`}
          module={module}
          hovered={props.hovered === module.id}
          selected={props.selected === module.id}
          onHover={props.onHover}
          onSelect={props.onSelect}
        />
      ))}
      <CameraRig selected={props.selected} />
      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        enablePan
        minZoom={30}
        maxZoom={120}
        maxPolarAngle={Math.PI / 2.15}
      />
    </Canvas>
  );
}

function Pipe({ from, to }: { from: ModuleId; to: ModuleId }) {
  const start = MODULES.find((module) => module.id === from);
  const end = MODULES.find((module) => module.id === to);
  const geometry = useMemo(() => {
    if (!start || !end) return null;
    const a = new THREE.Vector3(...start.position);
    const b = new THREE.Vector3(...end.position);
    const dir = b.clone().sub(a).setY(0).normalize();
    const fromRadius = from === "loop" ? 1.15 : 0.92;
    const toRadius = to === "loop" ? 1.15 : 0.92;
    const p0 = a.clone().add(dir.clone().multiplyScalar(fromRadius));
    const p1 = b.clone().sub(dir.clone().multiplyScalar(toRadius));
    p0.y = -0.18;
    p1.y = -0.18;
    const mid = p0.clone().lerp(p1, 0.5);
    mid.y = -0.02;
    const curve = new THREE.QuadraticBezierCurve3(p0, mid, p1);
    return new THREE.TubeGeometry(curve, 24, 0.055, 10, false);
  }, [from, to, start, end]);

  if (!geometry) return null;
  return (
    <mesh geometry={geometry} castShadow>
      <meshStandardMaterial color="#d5dee7" metalness={0.72} roughness={0.28} />
    </mesh>
  );
}

function HarnessModule({
  module,
  hovered,
  selected,
  onHover,
  onSelect,
}: {
  module: StudioModule;
  hovered: boolean;
  selected: boolean;
  onHover: (id: ModuleId | null) => void;
  onSelect: (id: ModuleId | null) => void;
}) {
  const group = useRef<THREE.Group>(null);
  const glow = useRef<THREE.Mesh>(null);
  const light = useRef<THREE.PointLight>(null);
  const lift = hovered || selected ? 0.16 : 0;
  const isLoop = module.id === "loop";
  const radius = isLoop ? 1.22 : 0.92;

  useFrame((_, delta) => {
    if (!group.current) return;
    group.current.position.y = THREE.MathUtils.damp(
      group.current.position.y,
      lift,
      8,
      delta,
    );
    const glowOn = hovered || selected ? 1 : 0;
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
        glowOn * 2.2,
        8,
        delta,
      );
    }
  });

  return (
    <group position={module.position}>
      <mesh ref={glow} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.48, 0]}>
        <circleGeometry args={[radius + 0.28, 32]} />
        <meshBasicMaterial
          color="#7eb6ff"
          transparent
          opacity={0}
          depthWrite={false}
        />
      </mesh>
      <pointLight
        ref={light}
        position={[0, -0.2, 0]}
        color="#7eb6ff"
        intensity={0}
        distance={3.2}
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
        <group position={[0, isLoop ? 0.62 : 0.4, 0]}>
          <ModuleIcon id={module.id} />
        </group>
        <Html position={[0, isLoop ? 1.35 : 1.05, 0]} center>
          <div
            className={`module-label${selected ? " active" : ""}`}
            data-module={module.id}
          >
            {module.title}
          </div>
        </Html>
      </group>
    </group>
  );
}

function SatelliteBody({ radius }: { radius: number }) {
  const ceramic = useMemo(() => hexGeometry(radius, 0.28), [radius]);
  const metal = useMemo(() => hexGeometry(radius + 0.04, 0.16), [radius]);
  const screwAt = radius * 0.62;

  return (
    <group>
      <mesh
        geometry={metal}
        position={[0, -0.08, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color="#b7c2cc" metalness={0.86} roughness={0.32} />
      </mesh>
      <mesh
        geometry={ceramic}
        position={[0, 0.08, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        castShadow
        receiveShadow
      >
        <meshPhysicalMaterial
          color="#f7f8fa"
          roughness={0.28}
          metalness={0.04}
          clearcoat={0.9}
        />
      </mesh>
      {[
        [screwAt, screwAt],
        [screwAt, -screwAt],
        [-screwAt, screwAt],
        [-screwAt, -screwAt],
      ].map(([x, z]) => (
        <Screw key={`${x}-${z}`} x={x} z={z} y={0.4} />
      ))}
      <mesh position={[radius * 0.92, 0.08, 0]}>
        <boxGeometry args={[0.1, 0.12, 0.32]} />
        <meshStandardMaterial color="#d4af37" metalness={0.82} roughness={0.28} />
      </mesh>
    </group>
  );
}

function LoopBody() {
  const ceramic = useMemo(() => hexGeometry(1.22, 0.42, 8), []);
  const metal = useMemo(() => hexGeometry(1.3, 0.2, 8), []);
  const glass = useMemo(() => hexGeometry(0.92, 0.16, 8), []);

  return (
    <group>
      <mesh
        geometry={metal}
        position={[0, -0.06, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        castShadow
      >
        <meshStandardMaterial color="#aeb8c2" metalness={0.88} roughness={0.3} />
      </mesh>
      <mesh
        geometry={ceramic}
        position={[0, 0.16, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        castShadow
      >
        <meshPhysicalMaterial
          color="#f8f9fb"
          roughness={0.26}
          metalness={0.04}
          clearcoat={0.95}
        />
      </mesh>
      <mesh
        geometry={glass}
        position={[0, 0.46, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <meshPhysicalMaterial
          color="#4ea0f5"
          roughness={0.08}
          metalness={0.08}
          transparent
          opacity={0.78}
          clearcoat={1}
        />
      </mesh>
      {[
        [0.72, 0.72],
        [0.72, -0.72],
        [-0.72, 0.72],
        [-0.72, -0.72],
      ].map(([x, z]) => (
        <Screw key={`${x}-${z}`} x={x} z={z} y={0.62} />
      ))}
      <mesh position={[0, 0.18, 1.18]}>
        <boxGeometry args={[0.28, 0.06, 0.04]} />
        <meshStandardMaterial
          color="#7ec8ff"
          emissive="#7ec8ff"
          emissiveIntensity={0.35}
        />
      </mesh>
    </group>
  );
}

function Screw({ x, y, z }: { x: number; y: number; z: number }) {
  return (
    <group position={[x, y, z]}>
      <mesh>
        <cylinderGeometry args={[0.055, 0.055, 0.035, 14]} />
        <meshStandardMaterial color="#9aa6b2" metalness={0.92} roughness={0.22} />
      </mesh>
      <mesh position={[0, 0.02, 0]}>
        <boxGeometry args={[0.07, 0.01, 0.014]} />
        <meshStandardMaterial color="#5d6974" metalness={0.7} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.02, 0]} rotation={[0, Math.PI / 2, 0]}>
        <boxGeometry args={[0.07, 0.01, 0.014]} />
        <meshStandardMaterial color="#5d6974" metalness={0.7} roughness={0.35} />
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
    bevelThickness: 0.035,
    bevelSize: 0.035,
    bevelSegments: 3,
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
      goal.set(module.position[0], 0.2, module.position[2]);
    } else {
      goal.set(0, 0, 0);
    }

    if (controls) {
      controls.target.lerp(goal, 1 - Math.exp(-3.4 * delta));
      controls.update();
    }

    if (camera instanceof THREE.OrthographicCamera) {
      const nextZoom = module ? 96 : 68;
      camera.zoom = THREE.MathUtils.damp(camera.zoom, nextZoom, 3.4, delta);
      camera.updateProjectionMatrix();
    }

    const zoomDone =
      !(camera instanceof THREE.OrthographicCamera) ||
      Math.abs(camera.zoom - (module ? 96 : 68)) < 0.4;
    const targetDone = !controls || controls.target.distanceTo(goal) < 0.03;
    if (zoomDone && targetDone) {
      animating.current = false;
    }
  });

  return null;
}
