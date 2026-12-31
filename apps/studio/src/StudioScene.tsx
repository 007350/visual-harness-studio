import { Html, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import { MODULES, type ModuleId, type StudioModule } from "./modules.ts";

type SceneProps = {
  visible: ModuleId[];
  selected: ModuleId | null;
  hovered: ModuleId | null;
  onHover: (id: ModuleId | null) => void;
  onSelect: (id: ModuleId | null) => void;
};

export function StudioScene(props: SceneProps) {
  return (
    <Canvas
      orthographic
      camera={{ position: [8.5, 8.5, 8.5], zoom: 48, near: 0.1, far: 80 }}
      gl={{ antialias: true }}
      onPointerMissed={() => props.onSelect(null)}
      style={{ width: "100%", height: "100%" }}
    >
      <color attach="background" args={["#f4f7fb"]} />
      <ambientLight intensity={0.9} />
      <directionalLight position={[6, 10, 4]} intensity={1.2} color="#f7fbff" />
      <directionalLight position={[-6, 4, -3]} intensity={0.4} color="#d7e7f7" />
      <StudioFloor />
      <Html position={[0, -8, 0]}>{null}</Html>
      {MODULES.filter((module) => props.visible.includes(module.id)).map(
        (module) => (
          <HarnessModule
            key={`module-${module.id}`}
            module={module}
            hovered={props.hovered === module.id}
            selected={props.selected === module.id}
            onHover={props.onHover}
            onSelect={props.onSelect}
          />
        ),
      )}
      <CameraRig selected={props.selected} />
      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        enablePan
        minZoom={28}
        maxZoom={120}
        maxPolarAngle={Math.PI / 2.15}
      />
    </Canvas>
  );
}

function StudioFloor() {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.42, 0]}>
        <circleGeometry args={[8.2, 64]} />
        <meshStandardMaterial color="#f3f7fb" roughness={0.92} metalness={0.04} />
      </mesh>
      <gridHelper args={[14, 14, "#c5d6e6", "#d7e4ef"]} position={[0, -0.41, 0]} />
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
  const lift = hovered || selected ? 0.22 : 0;
  const isLoop = module.id === "loop";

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
        glowOn * 0.7,
        8,
        delta,
      );
    }
    if (light.current) {
      light.current.intensity = THREE.MathUtils.damp(
        light.current.intensity,
        glowOn * 2.6,
        8,
        delta,
      );
    }
  });

  return (
    <group position={module.position}>
      <mesh ref={glow} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.38, 0]}>
        <circleGeometry args={[isLoop ? 1.35 : 1.15, 32]} />
        <meshBasicMaterial
          color="#7eb6ff"
          transparent
          opacity={0}
          depthWrite={false}
        />
      </mesh>
      <pointLight
        ref={light}
        position={[0, -0.05, 0]}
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
        <mesh castShadow>
          <boxGeometry args={isLoop ? [2.05, 0.5, 2.05] : [1.7, 0.42, 1.7]} />
          <ModuleMaterial finish={module.finish} />
        </mesh>
        <mesh position={[0, isLoop ? 0.3 : 0.26, 0]}>
          <cylinderGeometry args={[0.58, 0.58, 0.08, 32]} />
          <meshStandardMaterial
            color="#9eabb6"
            metalness={0.9}
            roughness={0.28}
          />
        </mesh>
        <mesh position={[0, isLoop ? 0.42 : 0.38, 0]}>
          <cylinderGeometry args={[0.46, 0.46, 0.14, 32]} />
          <meshPhysicalMaterial
            color="#d7ecff"
            roughness={0.08}
            metalness={0.05}
            transparent
            opacity={0.55}
            clearcoat={1}
          />
        </mesh>
        <Html position={[0, isLoop ? 1.45 : 0.92, 0]} center>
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

function ModuleMaterial({ finish }: { finish: StudioModule["finish"] }) {
  if (finish === "metal") {
    return (
      <meshStandardMaterial color="#b7c2cc" metalness={0.88} roughness={0.3} />
    );
  }
  if (finish === "glass") {
    return (
      <meshPhysicalMaterial
        color="#eef6ff"
        roughness={0.08}
        metalness={0.04}
        transparent
        opacity={0.62}
        clearcoat={1}
      />
    );
  }
  return (
    <meshPhysicalMaterial
      color="#f8f9fb"
      roughness={0.28}
      metalness={0.06}
      clearcoat={0.85}
    />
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
      goal.set(module.position[0], 0.2, module.position[2]);
    } else {
      goal.set(0, 0, 0);
    }

    if (controls) {
      controls.target.lerp(goal, 1 - Math.exp(-3.4 * delta));
      controls.update();
    }

    if (camera instanceof THREE.OrthographicCamera) {
      const nextZoom = module ? 78 : 48;
      camera.zoom = THREE.MathUtils.damp(camera.zoom, nextZoom, 3.4, delta);
      camera.updateProjectionMatrix();
    }

    const zoomDone =
      !(camera instanceof THREE.OrthographicCamera) ||
      Math.abs(camera.zoom - (module ? 78 : 48)) < 0.4;
    const targetDone = !controls || controls.target.distanceTo(goal) < 0.03;
    if (zoomDone && targetDone) {
      animating.current = false;
    }
  });

  return null;
}
