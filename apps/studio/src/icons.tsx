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
  return (
    <group>
      <mesh position={[-0.16, 0.03, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.16, 0.035, 12, 28]} />
        <meshStandardMaterial color="#f4fbff" emissive="#d7ecff" emissiveIntensity={0.35} metalness={0.1} roughness={0.16} />
      </mesh>
      <mesh position={[0.16, 0.03, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.16, 0.035, 12, 28]} />
        <meshStandardMaterial color="#f4fbff" emissive="#d7ecff" emissiveIntensity={0.35} metalness={0.1} roughness={0.16} />
      </mesh>
    </group>
  );
}

function ContextIcon() {
  return (
    <group>
      {[0, 0.1, 0.2].map((y, index) => (
        <mesh key={y} position={[0, y, 0]} rotation={[0, Math.PI / 6, 0]}>
          <cylinderGeometry args={[0.4 - index * 0.04, 0.4 - index * 0.04, 0.08, 6]} />
          <meshPhysicalMaterial
            color="#8ec8ff"
            transparent
            opacity={0.72}
            roughness={0.08}
            metalness={0.05}
            clearcoat={1}
          />
        </mesh>
      ))}
    </group>
  );
}

function ModelIcon() {
  return (
    <group>
      <mesh>
        <boxGeometry args={[0.42, 0.08, 0.42]} />
        <meshStandardMaterial color="#2b3138" metalness={0.45} roughness={0.4} />
      </mesh>
      {[-0.16, -0.05, 0.05, 0.16].map((offset) => (
        <mesh key={`x${offset}`} position={[offset, 0, 0.26]}>
          <boxGeometry args={[0.05, 0.04, 0.1]} />
          <meshStandardMaterial color="#c9a227" metalness={0.8} roughness={0.3} />
        </mesh>
      ))}
      {[-0.16, -0.05, 0.05, 0.16].map((offset) => (
        <mesh key={`z${offset}`} position={[offset, 0, -0.26]}>
          <boxGeometry args={[0.05, 0.04, 0.1]} />
          <meshStandardMaterial color="#c9a227" metalness={0.8} roughness={0.3} />
        </mesh>
      ))}
    </group>
  );
}

function PermissionIcon() {
  return (
    <mesh rotation={[0.15, 0, 0]}>
      <cylinderGeometry args={[0.32, 0.2, 0.12, 5]} />
      <meshPhysicalMaterial
        color="#5aa7f0"
        roughness={0.18}
        metalness={0.2}
        clearcoat={0.8}
      />
    </mesh>
  );
}

function ToolsIcon() {
  return (
    <group rotation={[0, 0.6, 0.2]}>
      <mesh>
        <torusGeometry args={[0.13, 0.035, 10, 20]} />
        <meshStandardMaterial color="#8d99a6" metalness={0.85} roughness={0.28} />
      </mesh>
      <mesh position={[0.22, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.035, 0.035, 0.38, 12]} />
        <meshStandardMaterial color="#8d99a6" metalness={0.85} roughness={0.28} />
      </mesh>
    </group>
  );
}

function OrchestrationIcon() {
  return (
    <group>
      <mesh position={[0, 0.02, 0.16]}>
        <sphereGeometry args={[0.08, 16, 16]} />
        <meshStandardMaterial color="#6d7c8b" metalness={0.4} roughness={0.35} />
      </mesh>
      <mesh position={[-0.16, 0.02, -0.12]}>
        <sphereGeometry args={[0.08, 16, 16]} />
        <meshStandardMaterial color="#6d7c8b" metalness={0.4} roughness={0.35} />
      </mesh>
      <mesh position={[0.16, 0.02, -0.12]}>
        <sphereGeometry args={[0.08, 16, 16]} />
        <meshStandardMaterial color="#6d7c8b" metalness={0.4} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.02, 0.02, 0.28, 8]} />
        <meshStandardMaterial color="#6d7c8b" metalness={0.4} roughness={0.35} />
      </mesh>
    </group>
  );
}

function HostIcon() {
  return (
    <group>
      <mesh>
        <boxGeometry args={[0.56, 0.1, 0.4]} />
        <meshStandardMaterial color="#3a4450" metalness={0.3} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.05, 0]}>
        <boxGeometry args={[0.4, 0.02, 0.26]} />
        <meshStandardMaterial color="#1b222b" roughness={0.5} />
      </mesh>
    </group>
  );
}

function SessionIcon() {
  return (
    <group>
      {[-0.1, 0, 0.1].map((z) => (
        <mesh key={z} position={[0, 0.02, z]}>
          <boxGeometry args={[0.46, 0.05, 0.07]} />
          <meshStandardMaterial color="#d9e4ef" metalness={0.1} roughness={0.4} />
        </mesh>
      ))}
    </group>
  );
}
