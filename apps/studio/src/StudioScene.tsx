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

const SCENE_SCALE = 1.3;

export function StudioScene(props: SceneProps) {
  const visibleModules = MODULES.filter((module) =>
    props.visible.includes(module.id),
  );

  return (
    <Canvas
      orthographic
      shadows
      camera={{ position: [7.4, 8.2, 7.4], zoom: 72, near: 0.1, far: 80 }}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}
      onPointerMissed={() => props.onSelect(null)}
      style={{ width: "100%", height: "100%" }}
    >
      <color attach="background" args={["#f4f7fb"]} />
      <ambientLight intensity={0.42} />
      <directionalLight
        castShadow
        position={[6, 11, 5]}
        intensity={1.55}
        color="#ffffff"
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-bias={-0.0002}
      />
      <directionalLight position={[-6, 5, -4]} intensity={0.42} color="#d5e6f6" />
      <directionalLight position={[0, 3, 6]} intensity={0.28} color="#ffffff" />
      <hemisphereLight args={["#ffffff", "#c9d7e6", 0.38]} />
      <group scale={SCENE_SCALE}>
        <ContactShadows
          position={[0, -0.5, 0]}
          opacity={0.34}
          scale={16}
          blur={2.2}
          far={4.5}
        />
        <Html position={[0, -8, 0]}>{null}</Html>
        {PIPE_LINKS.filter(
          ([from, to]) =>
            props.visible.includes(from) && props.visible.includes(to),
        ).map(([from, to], index) => (
          <Pipe key={`${from}-${to}`} from={from} to={to} delay={index * 0.18} />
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
      </group>
      <CameraRig selected={props.selected} />
      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        enablePan
        minZoom={30}
        maxZoom={130}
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
  const fromRadius = from === "loop" ? 1.28 : 0.98;
  const toRadius = to === "loop" ? 1.28 : 0.98;
  const p0 = a.clone().add(dir.clone().multiplyScalar(fromRadius));
  const p1 = b.clone().sub(dir.clone().multiplyScalar(toRadius));
  p0.y = -0.16;
  p1.y = -0.16;
  const mid = p0.clone().lerp(p1, 0.5);
  mid.y = 0.02;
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
  const geometry = useMemo(() => {
    if (!curve) return null;
    return new THREE.TubeGeometry(curve, 32, 0.048, 12, false);
  }, [curve]);
  const bead = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (!bead.current || !curve) return;
    const t = (clock.elapsedTime * 0.22 + delay) % 1;
    const point = curve.getPointAt(t);
    bead.current.position.copy(point);
  });

  if (!geometry) return null;
  return (
    <group>
      <mesh geometry={geometry} castShadow>
        <meshStandardMaterial
          color="#c5d0da"
          metalness={0.94}
          roughness={0.18}
        />
      </mesh>
      <mesh ref={bead}>
        <sphereGeometry args={[0.055, 12, 12]} />
        <meshStandardMaterial
          color="#8ec8ff"
          emissive="#5aa7f0"
          emissiveIntensity={1.4}
          roughness={0.2}
        />
      </mesh>
    </group>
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
  const radius = isLoop ? 1.28 : 0.98;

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
        glowOn * 0.5,
        8,
        delta,
      );
    }
    if (light.current) {
      light.current.intensity = THREE.MathUtils.damp(
        light.current.intensity,
        glowOn * 2.1,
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
        <group position={[0, isLoop ? 0.7 : 0.44, 0]}>
          <ModuleIcon id={module.id} />
        </group>
        <Html position={[0, isLoop ? 1.45 : 1.12, 0]} center>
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
  const ceramic = useMemo(() => hexGeometry(radius, 0.3), [radius]);
  const metal = useMemo(() => hexGeometry(radius + 0.045, 0.17), [radius]);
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
        <meshStandardMaterial color="#b9c3cc" metalness={0.96} roughness={0.16} />
      </mesh>
      <mesh
        geometry={ceramic}
        position={[0, 0.09, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        castShadow
        receiveShadow
      >
        <meshPhysicalMaterial
          color="#fbfcfd"
          roughness={0.18}
          metalness={0.02}
          clearcoat={1}
          clearcoatRoughness={0.12}
        />
      </mesh>
      {[
        [screwAt, screwAt],
        [screwAt, -screwAt],
        [-screwAt, screwAt],
        [-screwAt, -screwAt],
      ].map(([x, z]) => (
        <Screw key={`${x}-${z}`} x={x} z={z} y={0.43} />
      ))}
      <mesh position={[radius * 0.94, 0.1, 0]}>
        <boxGeometry args={[0.1, 0.12, 0.32]} />
        <meshStandardMaterial color="#d4af37" metalness={0.9} roughness={0.22} />
      </mesh>
    </group>
  );
}

function LoopBody() {
  const ceramic = useMemo(() => hexGeometry(1.28, 0.44, 8), []);
  const metal = useMemo(() => hexGeometry(1.36, 0.2, 8), []);
  const glass = useMemo(() => hexGeometry(0.98, 0.18, 8), []);
  const glassMat = useRef<THREE.MeshPhysicalMaterial>(null);
  const breath = useRef<THREE.PointLight>(null);

  useFrame(({ clock }) => {
    const pulse = 0.55 + Math.sin(clock.elapsedTime * 1.6) * 0.22;
    if (glassMat.current) {
      glassMat.current.emissiveIntensity = pulse;
    }
    if (breath.current) {
      breath.current.intensity = 1.1 + pulse;
    }
  });

  return (
    <group>
      <mesh
        geometry={metal}
        position={[0, -0.06, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        castShadow
      >
        <meshStandardMaterial color="#a8b3be" metalness={0.97} roughness={0.14} />
      </mesh>
      <mesh
        geometry={ceramic}
        position={[0, 0.16, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        castShadow
      >
        <meshPhysicalMaterial
          color="#fbfcfd"
          roughness={0.16}
          metalness={0.02}
          clearcoat={1}
          clearcoatRoughness={0.1}
        />
      </mesh>
      <mesh
        geometry={glass}
        position={[0, 0.5, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <meshPhysicalMaterial
          ref={glassMat}
          color="#0a2f6b"
          roughness={0.06}
          metalness={0.12}
          transparent
          opacity={0.62}
          clearcoat={1}
          clearcoatRoughness={0.08}
          emissive="#1a5fd0"
          emissiveIntensity={0.55}
        />
      </mesh>
      <pointLight
        ref={breath}
        position={[0, 0.7, 0]}
        color="#4ea0f5"
        intensity={1.4}
        distance={3.4}
      />
      {[
        [0.76, 0.76],
        [0.76, -0.76],
        [-0.76, 0.76],
        [-0.76, -0.76],
      ].map(([x, z]) => (
        <Screw key={`${x}-${z}`} x={x} z={z} y={0.66} />
      ))}
    </group>
  );
}

function Screw({ x, y, z }: { x: number; y: number; z: number }) {
  return (
    <group position={[x, y, z]}>
      <mesh>
        <cylinderGeometry args={[0.055, 0.055, 0.035, 14]} />
        <meshStandardMaterial color="#8f9ba6" metalness={0.96} roughness={0.16} />
      </mesh>
      <mesh position={[0, 0.02, 0]}>
        <boxGeometry args={[0.07, 0.01, 0.014]} />
        <meshStandardMaterial color="#4f5b66" metalness={0.75} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.02, 0]} rotation={[0, Math.PI / 2, 0]}>
        <boxGeometry args={[0.07, 0.01, 0.014]} />
        <meshStandardMaterial color="#4f5b66" metalness={0.75} roughness={0.3} />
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
    bevelThickness: 0.055,
    bevelSize: 0.05,
    bevelSegments: 5,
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
      const nextZoom = module ? 100 : 72;
      camera.zoom = THREE.MathUtils.damp(camera.zoom, nextZoom, 3.4, delta);
      camera.updateProjectionMatrix();
    }

    const zoomDone =
      !(camera instanceof THREE.OrthographicCamera) ||
      Math.abs(camera.zoom - (module ? 100 : 72)) < 0.4;
    const targetDone = !controls || controls.target.distanceTo(goal) < 0.03;
    if (zoomDone && targetDone) {
      animating.current = false;
    }
  });

  return null;
}
