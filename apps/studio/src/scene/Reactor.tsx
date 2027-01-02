import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { MAT, canvasTexture } from "./materials.ts";
import { TickRing } from "./parts.tsx";

// Project the emblem in view space so it stays legible while the gimbal turns.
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
  uniform float power;
  void main() {
    vec3 n = normalize(vNormal);
    vec2 p = n.xy;
    float rim = pow(1. - max(0., n.z), 2.4);
    vec3 key = normalize(vec3(-.42,.72,.55));
    float spec = max(0., dot(n, key));
    vec3 ink = mix(vec3(0., .008, .17), vec3(.02, .16, .98), .5 - .5 * p.y);
    ink += vec3(.5, .75, 1.6) * pow(spec, 36.);
    ink += vec3(.25, .6, 1.8) * pow(spec, 4.) * .22;
    ink += vec3(.08, .3, 1.3) * rim * .55;
    float mark = texture2D(emblem, p*.5+.5).a;
    gl_FragColor = vec4(ink*(.9+power*.4) + mark*vec3(1.7,2.1,2.5), 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const SPHERE_R = 0.8;
const RING_R = 0.86;

export function Reactor({ active, step }: { active: boolean; step: number }) {
  const assembly = useRef<THREE.Group>(null);
  const gimbal = useRef<THREE.Group>(null);
  const pulse = useRef<THREE.Mesh>(null);
  const previous = useRef(step);
  const age = useRef(1);
  const uniforms = useMemo(
    () => ({
      power: { value: 0 },
      emblem: {
        value: canvasTexture("reactor-mark", 512, 512, (ctx, w, h) => {
          ctx.translate(w / 2, h / 2);
          ctx.strokeStyle = "white";
          ctx.lineWidth = 34;
          ctx.lineCap = "round";
          ctx.beginPath();
          for (let i = 0; i <= 256; i++) {
            const a = (i * Math.PI) / 128;
            ctx.lineTo(150 * Math.sin(a), 72 * Math.sin(2 * a));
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
    if (assembly.current)
      assembly.current.position.y = 0.62 + 0.025 * Math.sin(t * 1.4);
    if (gimbal.current) gimbal.current.rotation.y += dt * (active ? 1.1 : 0.22);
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
      <group ref={assembly} position={[0, 0.62, 0]}>
        <mesh castShadow>
          <sphereGeometry args={[SPHERE_R, 80, 56]} />
          <shaderMaterial
            uniforms={uniforms}
            vertexShader={vertexShader}
            fragmentShader={fragmentShader}
          />
        </mesh>
        <group ref={gimbal}>
          <group rotation={[-Math.PI / 2 + 0.42, 0, 0]}>
            <mesh material={MAT.chrome}>
              <torusGeometry args={[RING_R, 0.024, 14, 160]} />
            </mesh>
            {[-1, 1].map((side) => (
              <group key={side} position={[side * RING_R, 0, 0]}>
                <mesh material={MAT.brass} rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.06, 0.06, 0.1, 28]} />
                </mesh>
                <mesh material={MAT.gunmetal} rotation={[0, 0, Math.PI / 2]} position={[side * 0.055, 0, 0]}>
                  <cylinderGeometry args={[0.038, 0.038, 0.026, 20]} />
                </mesh>
              </group>
            ))}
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
