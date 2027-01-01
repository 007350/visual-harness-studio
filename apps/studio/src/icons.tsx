import { useMemo } from "react";
import * as THREE from "three";
import type { ModuleId } from "./modules.ts";

export function ModuleIcon({ id }: { id: ModuleId }) {
  if (id === "loop") return <LoopIcon />;
  if (id === "context") return <ContextIcon />;
  if (id === "model") return <ModelIcon />;
  if (id === "permission") return <PermissionIcon />;
  if (id === "tools") return <ToolsIcon />;
  if (id === "orchestration") return <OrchestrationIcon />;
  if (id === "host") return <HostIcon />;
  return <SessionIcon />;
}

export function createLoopGeometry() {
  const points: THREE.Vector3[] = [];
  for (let i = 0; i <= 96; i += 1) {
    const t = (i / 96) * Math.PI * 2;
    const denom = 1 + Math.sin(t) ** 2;
    points.push(
      new THREE.Vector3(
        (0.34 * Math.cos(t)) / denom,
        0.02,
        (0.34 * Math.sin(t) * Math.cos(t)) / denom,
      ),
    );
  }
  const curve = new THREE.CatmullRomCurve3(points, true);
  return new THREE.TubeGeometry(curve, 128, 0.028, 12, true);
}

function LoopIcon() {
  const geometry = useMemo(() => createLoopGeometry(), []);

  return (
    <mesh geometry={geometry}>
      <meshPhysicalMaterial
        color="#f7fbff"
        emissive="#d7ecff"
        emissiveIntensity={0.55}
        metalness={0.08}
        roughness={0.12}
        clearcoat={1}
        clearcoatRoughness={0.08}
      />
    </mesh>
  );
}

function ContextIcon() {
  return (
    <group>
      {[0, 0.07, 0.14].map((y, index) => (
        <mesh key={y} position={[index * 0.012, y, -index * 0.01]} rotation={[0, Math.PI / 6, 0]}>
          <cylinderGeometry args={[0.3 - index * 0.018, 0.3 - index * 0.018, 0.045, 6]} />
          <meshPhysicalMaterial
            color="#5aa8ef"
            roughness={0.05}
            metalness={0.02}
            transparent
            opacity={0.68}
            depthWrite={false}
            clearcoat={1}
            clearcoatRoughness={0.04}
          />
        </mesh>
      ))}
    </group>
  );
}

function ModelIcon() {
  const pins = [-0.15, -0.05, 0.05, 0.15];
  return (
    <group>
      <mesh>
        <boxGeometry args={[0.4, 0.055, 0.4]} />
        <meshPhysicalMaterial color="#3d4752" metalness={0.62} roughness={0.22} />
      </mesh>
      <mesh position={[0, 0.03, 0]}>
        <boxGeometry args={[0.22, 0.02, 0.22]} />
        <meshPhysicalMaterial
          color="#1a2128"
          metalness={0.4}
          roughness={0.22}
          clearcoat={0.4}
        />
      </mesh>
      {pins.map((offset) => (
        <mesh key={`n${offset}`} position={[offset, 0, 0.23]}>
          <boxGeometry args={[0.035, 0.018, 0.07]} />
          <meshPhysicalMaterial color="#d4b24a" metalness={1} roughness={0.16} />
        </mesh>
      ))}
      {pins.map((offset) => (
        <mesh key={`s${offset}`} position={[offset, 0, -0.23]}>
          <boxGeometry args={[0.035, 0.018, 0.07]} />
          <meshPhysicalMaterial color="#d4b24a" metalness={1} roughness={0.16} />
        </mesh>
      ))}
      {pins.map((offset) => (
        <mesh key={`e${offset}`} position={[0.23, 0, offset]}>
          <boxGeometry args={[0.07, 0.018, 0.035]} />
          <meshPhysicalMaterial color="#d4b24a" metalness={1} roughness={0.16} />
        </mesh>
      ))}
      {pins.map((offset) => (
        <mesh key={`w${offset}`} position={[-0.23, 0, offset]}>
          <boxGeometry args={[0.07, 0.018, 0.035]} />
          <meshPhysicalMaterial color="#d4b24a" metalness={1} roughness={0.16} />
        </mesh>
      ))}
    </group>
  );
}

function shieldShape(scale = 1) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.3 * scale);
  shape.bezierCurveTo(0.08 * scale, 0.26 * scale, 0.18 * scale, 0.22 * scale, 0.22 * scale, 0.16 * scale);
  shape.lineTo(0.2 * scale, -0.02 * scale);
  shape.bezierCurveTo(0.18 * scale, -0.16 * scale, 0.1 * scale, -0.26 * scale, 0, -0.32 * scale);
  shape.bezierCurveTo(-0.1 * scale, -0.26 * scale, -0.18 * scale, -0.16 * scale, -0.2 * scale, -0.02 * scale);
  shape.lineTo(-0.22 * scale, 0.16 * scale);
  shape.bezierCurveTo(-0.18 * scale, 0.22 * scale, -0.08 * scale, 0.26 * scale, 0, 0.3 * scale);
  shape.closePath();
  return shape;
}

function PermissionIcon() {
  const outer = useMemo(
    () =>
      new THREE.ExtrudeGeometry(shieldShape(1), {
        depth: 0.045,
        bevelEnabled: true,
        bevelThickness: 0.012,
        bevelSize: 0.01,
        bevelSegments: 4,
      }),
    [],
  );
  const inner = useMemo(
    () =>
      new THREE.ExtrudeGeometry(shieldShape(0.72), {
        depth: 0.02,
        bevelEnabled: true,
        bevelThickness: 0.006,
        bevelSize: 0.005,
        bevelSegments: 3,
      }),
    [],
  );

  return (
    <group rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} scale={1.18}>
      <mesh geometry={outer}>
        <meshPhysicalMaterial
          color="#d7e6f4"
          metalness={0.85}
          roughness={0.12}
          clearcoat={1}
          clearcoatRoughness={0.06}
          envMapIntensity={1.6}
        />
      </mesh>
      <mesh geometry={inner} position={[0, 0, 0.03]}>
        <meshPhysicalMaterial
          color="#2f78c8"
          metalness={0.25}
          roughness={0.16}
          clearcoat={1}
          clearcoatRoughness={0.08}
        />
      </mesh>
      <mesh position={[0, 0.02, 0.055]}>
        <boxGeometry args={[0.07, 0.055, 0.018]} />
        <meshPhysicalMaterial color="#eef5fb" metalness={0.4} roughness={0.18} />
      </mesh>
      <mesh position={[0, 0.055, 0.055]}>
        <torusGeometry args={[0.028, 0.008, 10, 18, Math.PI]} />
        <meshPhysicalMaterial color="#eef5fb" metalness={0.55} roughness={0.14} />
      </mesh>
      <mesh position={[0, 0.018, 0.066]}>
        <cylinderGeometry args={[0.008, 0.008, 0.012, 10]} />
        <meshPhysicalMaterial color="#1d4f86" metalness={0.3} roughness={0.2} />
      </mesh>
    </group>
  );
}

export function createWrenchGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.28, -0.035);
  shape.lineTo(0.08, -0.035);
  shape.lineTo(0.12, -0.07);
  shape.lineTo(0.2, -0.07);
  shape.lineTo(0.2, -0.028);
  shape.lineTo(0.15, -0.028);
  shape.lineTo(0.15, 0.028);
  shape.lineTo(0.2, 0.028);
  shape.lineTo(0.2, 0.07);
  shape.lineTo(0.12, 0.07);
  shape.lineTo(0.08, 0.035);
  shape.lineTo(-0.28, 0.035);
  shape.quadraticCurveTo(-0.34, 0.035, -0.34, 0);
  shape.quadraticCurveTo(-0.34, -0.035, -0.28, -0.035);
  const hole = new THREE.Path();
  hole.absarc(-0.27, 0, 0.016, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.028,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 3,
  });
}

function ToolsIcon() {
  const wrench = useMemo(() => createWrenchGeometry(), []);

  return (
    <group rotation={[-Math.PI / 2, 0, 0.35]} position={[0, 0.03, 0]} scale={1.22}>
      <mesh geometry={wrench}>
        <meshPhysicalMaterial
          color="#e6edf2"
          metalness={1}
          roughness={0.1}
          clearcoat={0.7}
          clearcoatRoughness={0.08}
          envMapIntensity={1.7}
        />
      </mesh>
      <mesh position={[0.02, 0, 0.03]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.012, 0.012, 0.01, 12]} />
        <meshPhysicalMaterial color="#8b98a4" metalness={1} roughness={0.16} />
      </mesh>
    </group>
  );
}

function OrchestrationIcon() {
  const nodes: [number, number][] = [
    [0, 0.16],
    [-0.15, -0.1],
    [0.15, -0.1],
  ];
  return (
    <group>
      {nodes.map(([x, z]) => (
        <mesh key={`${x}-${z}`} position={[x, 0.03, z]}>
          <sphereGeometry args={[0.055, 20, 20]} />
          <meshPhysicalMaterial color="#6f7e8c" metalness={0.7} roughness={0.18} />
        </mesh>
      ))}
      <mesh position={[-0.07, 0.03, 0.03]} rotation={[0, 0.55, Math.PI / 2]}>
        <cylinderGeometry args={[0.012, 0.012, 0.28, 10]} />
        <meshPhysicalMaterial color="#8b98a6" metalness={0.8} roughness={0.16} />
      </mesh>
      <mesh position={[0.07, 0.03, 0.03]} rotation={[0, -0.55, Math.PI / 2]}>
        <cylinderGeometry args={[0.012, 0.012, 0.28, 10]} />
        <meshPhysicalMaterial color="#8b98a6" metalness={0.8} roughness={0.16} />
      </mesh>
      <mesh position={[0, 0.03, -0.1]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.012, 0.012, 0.3, 10]} />
        <meshPhysicalMaterial color="#8b98a6" metalness={0.8} roughness={0.16} />
      </mesh>
    </group>
  );
}

function HostIcon() {
  return (
    <group>
      <mesh position={[0, 0.01, 0.02]}>
        <boxGeometry args={[0.52, 0.04, 0.36]} />
        <meshPhysicalMaterial color="#6d7b88" metalness={0.55} roughness={0.22} />
      </mesh>
      <mesh position={[0, 0.12, -0.12]} rotation={[-0.18, 0, 0]}>
        <boxGeometry args={[0.48, 0.28, 0.03]} />
        <meshPhysicalMaterial color="#8b98a6" metalness={0.4} roughness={0.24} />
      </mesh>
      <mesh position={[0, 0.12, -0.1]} rotation={[-0.18, 0, 0]}>
        <boxGeometry args={[0.4, 0.2, 0.012]} />
        <meshPhysicalMaterial color="#1c2834" roughness={0.35} />
      </mesh>
      <mesh position={[-0.12, 0.13, -0.09]} rotation={[-0.18, 0, 0]}>
        <boxGeometry args={[0.08, 0.018, 0.01]} />
        <meshStandardMaterial color="#7dcea0" emissive="#3d9a68" emissiveIntensity={0.4} />
      </mesh>
    </group>
  );
}

function SessionIcon() {
  return (
    <group>
      {[0, 0.045, 0.09].map((y, index) => (
        <group key={y} position={[index * 0.012, y, -index * 0.01]}>
          <mesh>
            <boxGeometry args={[0.42, 0.028, 0.28]} />
            <meshPhysicalMaterial
            color="#8ea6bf"
            roughness={0.22}
            metalness={0.12}
            clearcoat={0.7}
          />
          </mesh>
          <mesh position={[0, 0.016, 0.04]}>
            <boxGeometry args={[0.28, 0.006, 0.018]} />
            <meshStandardMaterial color="#4f6c88" roughness={0.4} />
          </mesh>
          <mesh position={[-0.04, 0.016, -0.02]}>
            <boxGeometry args={[0.2, 0.006, 0.014]} />
            <meshStandardMaterial color="#6f8aa4" roughness={0.4} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
