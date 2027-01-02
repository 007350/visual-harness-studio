import { useGLTF } from "@react-three/drei";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { MAT, glassMaterial } from "./materials.ts";
import { Instanced, RingBolts, gearGeometry, turnedGeometry, type InstanceItem } from "./parts.tsx";

const URL = "/models/platform.glb";

export const PLATFORM_TOP = -0.3;
export const WELL_R = 1.18;
export const HUB_R = 1.42;
export const RIM = 0.07;

export function Platform() {
  const { scene } = useGLTF(URL);
  const materials = useMemo(
    () => ({
      Aluminum: new THREE.MeshPhysicalMaterial({
        color: "#c9ced5",
        metalness: 0.92,
        roughness: 0.52,
        roughnessMap: latheRoughnessMap(),
        anisotropy: 0.12,
        clearcoat: 0.2,
        clearcoatRoughness: 0.25,
        envMapIntensity: 1.0,
      }),
      Polished: new THREE.MeshPhysicalMaterial({
        color: "#eef1f4",
        metalness: 1,
        roughness: 0.23,
        envMapIntensity: 1.32,
      }),
      Seat: new THREE.MeshStandardMaterial({
        color: "#ffffff",
        map: seatShade(),
        metalness: 0.3,
        roughness: 0.8,
        envMapIntensity: 0.4,
      }),
      Dark: MAT.recess,
    }),
    [],
  );
  const model = useMemo(() => {
    const clone = scene.clone();
    clone.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      node.castShadow = node.receiveShadow = true;
      const name = (node.material as THREE.Material).name;
      const key = node.name.startsWith("Seat_") ? "Seat" : name;
      if (key in materials) {
        node.material = materials[key as keyof typeof materials];
      }
    });
    return clone;
  }, [scene, materials]);
  useEffect(() => () => {
    materials.Aluminum.roughnessMap?.dispose();
    materials.Seat.map?.dispose();
    materials.Seat.dispose();
    materials.Aluminum.dispose();
    materials.Polished.dispose();
  }, [materials]);

  return (
    <group>
      <primitive object={model} />
      <PlatformRim />
    </group>
  );
}

const CHASSIS_BASE = turnedGeometry([
  [0, -1.08], [5.81, -1.08], [5.92, -1.01], [5.92, -0.965],
  [5.87, -0.924], [0, -0.924],
], 192);
const CHASSIS_WALL = new THREE.CylinderGeometry(5.46, 5.46, 0.35, 192, 1, true);
const CHASSIS_WINDOW = new THREE.CylinderGeometry(5.889, 5.889, 0.326, 192, 1, true);
const CHASSIS_POST = turnedGeometry([
  [0, 0], [0.083, 0], [0.092, 0.027], [0.092, 0.066], [0.058, 0.079],
  [0.058, 0.287], [0.086, 0.304], [0.086, 0.348], [0, 0.348],
], 20);
const CHASSIS_GEAR = gearGeometry(0.132, 16, 0.022, 0.032, 0.27, 0.004);
const CHASSIS_HUB = new THREE.CylinderGeometry(0.039, 0.044, 0.068, 18).rotateX(Math.PI / 2);
const CHASSIS_PIPE = new THREE.TorusGeometry(5.655, 0.022, 10, 192);
const CHASSIS_LIGHT = new THREE.TorusGeometry(5.852, 0.017, 10, 192);
const CHASSIS_GLASS = glassMaterial("#93c7ed", 0.16);

function rimPositions(count: number, radius: number, y: number, phase = 0): InstanceItem[] {
  return Array.from({ length: count }, (_, index) => {
    const angle = phase + index * Math.PI * 2 / count;
    return {
      p: [Math.sin(angle) * radius, y, Math.cos(angle) * radius],
      r: [0, angle, 0],
    };
  });
}

const CHASSIS_POSTS = rimPositions(24, 5.807, -0.947);
const CHASSIS_MOTORS = rimPositions(24, 5.762, -0.769, Math.PI / 24);

function PlatformRim() {
  return (
    <group>
      <mesh geometry={CHASSIS_BASE} material={MAT.brushed} castShadow receiveShadow />
      <mesh geometry={CHASSIS_WALL} position={[0, -0.78, 0]} material={MAT.recess} />
      <mesh geometry={CHASSIS_PIPE} position={[0, -0.695, 0]} rotation={[-Math.PI / 2, 0, 0]} material={MAT.copper} />
      <mesh geometry={CHASSIS_LIGHT} position={[0, -0.906, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <meshBasicMaterial color={[0.05, 0.78, 1.7]} />
      </mesh>
      <Instanced geometry={CHASSIS_POST} material={MAT.brushed} items={CHASSIS_POSTS} />
      <Instanced geometry={CHASSIS_GEAR} material={MAT.brass} items={CHASSIS_MOTORS} />
      <Instanced geometry={CHASSIS_HUB} material={MAT.chrome} items={CHASSIS_MOTORS} />
      <mesh geometry={CHASSIS_WINDOW} position={[0, -0.778, 0]} material={CHASSIS_GLASS} />
      <RingBolts radius={5.49} y={PLATFORM_TOP} count={14} phase={Math.PI / 14} scale={0.69} />
    </group>
  );
}

/** Load a Blender-built part and swap its placeholder materials for studio ones. */
export function Model({
  url,
  materials,
  name,
}: {
  url: string;
  materials: Record<string, THREE.Material>;
  name?: string;
}) {
  const { scene } = useGLTF(url);
  useEffect(() => {
    scene.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      node.castShadow = node.receiveShadow = true;
      const key = (node.material as THREE.Material).name;
      if (key in materials) node.material = materials[key];
    });
  }, [scene, materials]);
  return <primitive object={scene} name={name} />;
}

export const CREAM = new THREE.MeshPhysicalMaterial({
  color: "#d8d2c5",
  metalness: 0.04,
  roughness: 0.4,
  clearcoat: 0.35,
  clearcoatRoughness: 0.3,
  envMapIntensity: 0.8,
});

/** Light centre falling into shadow at the well wall. */
function seatShade() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const gradient = ctx.createRadialGradient(128, 128, 60, 128, 128, 128);
  gradient.addColorStop(0, "#b4bac2");
  gradient.addColorStop(0.7, "#8f959d");
  gradient.addColorStop(1, "#555b63");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(canvas);
}

/** Concentric lathe marks for the platform top. */
export function latheRoughnessMap() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext("2d")!;
  const image = ctx.createImageData(1024, 1024);
  const rand = mulberry32(7);
  const rings = 900;
  const noise = Array.from({ length: rings }, () => 199 + rand() * 16);
  for (let y = 0; y < 1024; y++) {
    for (let x = 0; x < 1024; x++) {
      const dx = x - 512;
      const dy = y - 512;
      const radius = Math.sqrt(dx * dx + dy * dy);
      const index = Math.min(rings - 1, Math.floor((radius / 512) * rings));
      const angle = Math.atan2(dy, dx);
      const streak = 1.2 * Math.sin(angle * 96 + radius * 0.08);
      const value = Math.max(0, Math.min(255, noise[index] + streak));
      const offset = (y * 1024 + x) * 4;
      image.data[offset] = image.data[offset + 1] = image.data[offset + 2] = value;
      image.data[offset + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 4;
  return texture;
}

function mulberry32(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
