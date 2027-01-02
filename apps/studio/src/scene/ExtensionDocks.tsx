import { Text } from "@react-three/drei";
import type { Skill } from "../../../../src/skills.ts";
import { MAT } from "./materials.ts";
import { plateGeometry, Cable, Led } from "./parts.tsx";
import { PLATFORM_TOP } from "./Platform.tsx";

export type DockControls = {
  skill?: Skill["name"];
  connected: boolean;
  onSkill: () => void;
  onPlug: () => void;
};

const base = plateGeometry(1.42, 0.8, 0.1, 0.15);
const deck = plateGeometry(1.34, 0.73, 0.13, 0.12);
const tag = plateGeometry(1.03, 0.24, 0.014, 0.05, 0.004);
const slot = plateGeometry(1.04, 0.22, 0.04, 0.055, 0.008);
const cartridge = plateGeometry(0.91, 0.53, 0.116, 0.07);
const port = plateGeometry(0.37, 0.21, 0.03, 0.06, 0.006);
const socket = plateGeometry(0.296, 0.128, 0.036, 0.038, 0.004);
const pin = plateGeometry(0.065, 0.09, 0.009, 0.006, 0.002);

function Cartridge({ name }: { name?: Skill["name"] }) {
  return (
    <group position={[0, 0.245, -0.14]}>
      <mesh geometry={slot} rotation={[-Math.PI / 2, 0, 0]} material={MAT.recess} />
      {name && (
        <group position={[0, 0.225, 0]} rotation={[-0.23, 0, 0]}>
          <mesh geometry={cartridge} castShadow>
            <meshStandardMaterial color={name === "review-add" ? "#3463c6" : "#7b50c4"} metalness={0.32} />
          </mesh>
          <mesh position={[0, 0.06, 0.066]} material={MAT.ceramic}>
            <boxGeometry args={[0.72, 0.19, 0.015]} />
          </mesh>
          <Text position={[0, 0.06, 0.078]} font="/fonts/Arial-Bold.ttf" fontSize={0.123} color="#253455">
            {name === "review-add" ? "REVIEW" : "VERIFY"}
          </Text>
          {[-3,-2,-1,0,1,2,3].map(i => (
            <mesh key={i} geometry={pin} position={[i * 0.095, -0.13, 0.064]} material={MAT.brass} />
          ))}
        </group>
      )}
    </group>
  );
}

function Ports({ connected }: { connected: boolean }) {
  return (
    <group position={[0, 0.25, -0.14]}>
      {[-0.3, 0.3].map(x => (
        <group key={x} position={[x, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <mesh geometry={port} material={MAT.chrome} />
          <mesh geometry={socket} position={[0, 0, 0.012]} material={MAT.recess} />
          {connected && (
            <mesh position={[0, 0, 0.135]} castShadow>
              <boxGeometry args={[0.24, 0.12, 0.25]} />
              <meshStandardMaterial color="#10958e" metalness={0.28} />
            </mesh>
          )}
        </group>
      ))}
      {connected && (
        <Cable points={[[-0.3, 0.22, 0], [-0.29, 0.43, 0], [0, 0.55, -0.1], [0.29, 0.43, 0], [0.3, 0.22, 0]]} radius={0.052} />
      )}
    </group>
  );
}

// Two empty spaces between the existing wells, facing the home camera.
export function ExtensionDocks({ dock, running, checking, reading }: {
  dock: DockControls;
  running: boolean;
  checking: boolean;
  reading: boolean;
}) {
  return (
    <group rotation={[0, Math.PI / 4, 0]}>
      {(["Skills", "MCP"] as const).map(title => {
        const skills = title === "Skills";
        const active = skills ? reading : checking;
        const attached = skills ? !!dock.skill : dock.connected;
        return (
          <group key={title} name={title} position={[skills ? -3.79 : 3.79, PLATFORM_TOP, 3.52]}
            onClick={event => {
              event.stopPropagation();
              if (!running && event.delta < 5) (skills ? dock.onSkill : dock.onPlug)();
            }}>
            <group rotation={[-Math.PI / 2, 0, 0]}>
              <mesh geometry={base} material={MAT.gunmetal} position={[0, 0, 0.048]} receiveShadow />
              <mesh geometry={deck} material={MAT.shell} position={[0, 0, 0.16]} castShadow receiveShadow />
              <mesh geometry={tag} material={MAT.gunmetal} position={[0, -0.178, 0.236]} />
              <Text position={[-0.065, -0.18, 0.249]} font="/fonts/Arial-Bold.ttf" fontSize={0.167}
                color={active ? "#87ffe9" : "white"} letterSpacing={0.045}>
                {title.toUpperCase()}
              </Text>
            </group>
            <Led position={[0.39, 0.245, 0.18]} radius={0.048}
              color={attached ? (skills ? "#a77aff" : "#13efce") : "#5b6874"} boost={active ? 7 : attached ? 1.1 : 0} />
            {skills ? <Cartridge name={dock.skill} /> : <Ports connected={dock.connected} />}
          </group>
        );
      })}
    </group>
  );
}
