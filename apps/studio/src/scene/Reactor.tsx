import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { MAT, canvasTexture } from "./materials.ts";
import { TickRing } from "./parts.tsx";

// Project the emblem in view space so it stays legible through the rotating gimbals.
const vertexShader = `
  varying vec3 vNormal;
  void main() {
    vNormal = normalMatrix * normal;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }
`;

const fragmentShader = `
  varying vec3 vNormal;
  uniform sampler2D emblem;
  uniform float phase;
  uniform float power;
  void main() {
    vec3 n = normalize(vNormal);
    vec2 p = n.xy;
    float rim = pow(1. - max(0., n.z), 2.);
    float flow = sin(8.*p.y + 3.*sin(3.*p.x + phase) + phase);
    vec3 ink = mix(vec3(.002,.009,.085), vec3(.004,.135,1.18), .5-.46*p.y+.09*flow);
    ink += vec3(.01,.38,.86) * pow(max(0., -p.y), 3.);
    ink += vec3(.02,.48,1.9) * rim;
    ink += vec3(.14,.29,.52)*pow(max(0.,dot(n,normalize(vec3(-.38,.72,.76)))),12.);
    float strip = smoothstep(.935,.95,dot(n,normalize(vec3(-.45,.79,.58))));
    ink += vec3(1.35,1.58,1.84) * strip * smoothstep(.59,.72,p.y);
    float mark = texture2D(emblem, p*.5+.5).a;
    gl_FragColor = vec4(ink*(.92+power*.45) + mark*vec3(1.75,2.5,3.2),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function Rotor({ radius, inner }: { radius: number; inner?: boolean }) {
  return (
    <group rotation={[-Math.PI / 2, 0, 0]}>
      <mesh material={inner ? MAT.brushed : MAT.shellCool} castShadow>
        <torusGeometry args={[radius, inner ? 0.032 : 0.045, 12, 128]} />
      </mesh>
      <mesh material={MAT.chrome} position={[0, 0, 0.035]}>
        <torusGeometry args={[radius, 0.009, 8, 128]} />
      </mesh>
      {[0, Math.PI].map((angle) => (
        <group key={angle} rotation={[0, 0, angle]}>
          <mesh material={MAT.gunmetal} rotation={[0, 0, -0.52]}>
            <torusGeometry args={[radius, 0.049, 12, 48, 1.04]} />
          </mesh>
          <mesh position={[0, 0, 0.049]} rotation={[0, 0, -0.44]}>
            <torusGeometry args={[radius, 0.012, 8, 40, 0.88]} />
            <meshBasicMaterial color={[0.04, 0.65, 2.6]} />
          </mesh>
          <mesh
            material={MAT.brass}
            position={[0, radius, 0]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <cylinderGeometry args={[0.068, 0.068, 0.088, 24]} />
          </mesh>
          <mesh material={MAT.blackMetal} position={[0, radius, 0.045]}>
            <circleGeometry args={[0.034, 20]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export function Reactor({ active, step }: { active: boolean; step: number }) {
  const assembly = useRef<THREE.Group>(null);
  const inner = useRef<THREE.Group>(null);
  const outer = useRef<THREE.Group>(null);
  const pulse = useRef<THREE.Mesh>(null);
  const previous = useRef(step);
  const age = useRef(1);
  const uniforms = useMemo(
    () => ({
      phase: { value: 0 },
      power: { value: 0 },
      emblem: {
        value: canvasTexture("reactor-mark", 512, 512, (ctx, w, h) => {
          ctx.translate(w / 2, h / 2);
          ctx.strokeStyle = "white";
          ctx.lineWidth = 30;
          ctx.beginPath();
          for (let i = 0; i <= 256; i++) {
            const a = (i * Math.PI) / 128;
            ctx.lineTo(145 * Math.sin(a), 68 * Math.sin(2 * a));
          }
          ctx.closePath();
          ctx.stroke();
        }),
      },
    }),
    [],
  );
  useFrame(({ clock }, delta) => {
    if (previous.current !== step) {
      previous.current = step;
      age.current = step ? 0 : 1;
    }
    const t = clock.elapsedTime;
    const dt = Math.min(delta, 0.075);
    age.current = Math.min(1, age.current + dt * 2);
    uniforms.power.value =
      0.16 + 0.12 * Math.sin(t * 1.8) + (active ? 0.5 : 0) + (1 - age.current);
    uniforms.phase.value += dt * (active ? 3 : 0.55);
    if (assembly.current)
      assembly.current.position.y = 0.45 + 0.025 * Math.sin(t * 1.4);
    if (inner.current) inner.current.rotation.y += dt * (active ? 2.2 : 0.38);
    if (outer.current) outer.current.rotation.y -= dt * (active ? 1.56 : 0.24);
    if (pulse.current) {
      pulse.current.scale.setScalar(0.54 + age.current * 1.15);
      (pulse.current.material as THREE.MeshBasicMaterial).opacity =
        1 - age.current;
    }
  });
  return (
    <>
      <mesh
        ref={pulse}
        position={[0, -0.21, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <ringGeometry args={[0.965, 1, 128]} />
        <meshBasicMaterial color="#42cfff" transparent depthWrite={false} />
      </mesh>
      <TickRing
        radius={0.54}
        y={-0.35}
        count={48}
        length={0.09}
        width={0.014}
        material={MAT.silver}
        longEvery={4}
      />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.344, 0]}>
        <torusGeometry args={[0.435, 0.018, 10, 96]} />
        <meshBasicMaterial color={[0.02, 0.53, 2.7]} />
      </mesh>
      <group ref={assembly} position={[0, 0.45, 0]}>
        <mesh>
          <sphereGeometry args={[0.495, 72, 48]} />
          <shaderMaterial
            uniforms={uniforms}
            vertexShader={vertexShader}
            fragmentShader={fragmentShader}
          />
        </mesh>
        <group rotation={[0.05, 0, -0.52]}>
          <group ref={inner}>
            <Rotor radius={0.667} inner />
          </group>
        </group>
        <group rotation={[0.44, 0, 0.43]}>
          <group ref={outer}>
            <Rotor radius={0.864} />
          </group>
        </group>
        <pointLight
          color="#4daaff"
          intensity={active ? 1.3 : 0.65}
          distance={1.9}
        />
      </group>
    </>
  );
}
