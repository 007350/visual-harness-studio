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

function LoopIcon() {
  const geometry = useMemo(() => {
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
  }, []);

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
            opacity={0.55}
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

function PermissionIcon() {
  const geometry = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.28);
    shape.lineTo(0.2, 0.16);
    shape.lineTo(0.18, -0.04);
    shape.quadraticCurveTo(0.1, -0.22, 0, -0.3);
    shape.quadraticCurveTo(-0.1, -0.22, -0.18, -0.04);
    shape.lineTo(-0.2, 0.16);
    shape.closePath();
    return new THREE.ExtrudeGeometry(shape, {
      depth: 0.05,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.01,
      bevelSegments: 3,
    });
  }, []);

  return (
    <mesh geometry={geometry} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
      <meshPhysicalMaterial
        color="#4ea0ea"
        roughness={0.12}
        metalness={0.18}
        clearcoat={1}
        clearcoatRoughness={0.08}
      />
    </mesh>
  );
}

function ToolsIcon() {
  return (
    <group rotation={[0, 0.55, 0.15]}>
      <mesh position={[-0.12, 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.09, 0.022, 12, 24, Math.PI * 1.35]} />
        <meshPhysicalMaterial color="#7f8c99" metalness={0.95} roughness={0.16} />
      </mesh>
      <mesh position={[0.1, 0.02, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.02, 0.024, 0.34, 14]} />
        <meshPhysicalMaterial color="#7f8c99" metalness={0.95} roughness={0.16} />
      </mesh>
      <mesh position={[0.28, 0.02, 0]}>
        <boxGeometry args={[0.05, 0.03, 0.08]} />
        <meshPhysicalMaterial color="#6f7c88" metalness={0.95} roughness={0.18} />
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
              color="#c5d3e0"
              roughness={0.22}
              metalness={0.08}
              clearcoat={0.6}
            />
          </mesh>
          <mesh position={[0, 0.016, 0.04]}>
            <boxGeometry args={[0.28, 0.006, 0.018]} />
            <meshStandardMaterial color="#8aa0b4" roughness={0.4} />
          </mesh>
          <mesh position={[-0.04, 0.016, -0.02]}>
            <boxGeometry args={[0.2, 0.006, 0.014]} />
            <meshStandardMaterial color="#b7c6d4" roughness={0.4} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
