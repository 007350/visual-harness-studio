import { useGLTF } from "@react-three/drei";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { MAT } from "./materials.ts";

const URL = "/models/platform.glb";

export const PLATFORM_TOP = -0.3;
export const WELL_R = 1.18;
export const HUB_R = 1.42;
export const RIM = 0.07;

export function Platform() {
  const { scene } = useGLTF(URL);
  const lathe = useMemo(() => latheRoughnessMap(), []);
  const materials = useMemo(
    () => ({
      Aluminum: new THREE.MeshPhysicalMaterial({
        color: "#c9ced5",
        metalness: 0.92,
        roughness: 0.55,
        roughnessMap: lathe,
        anisotropy: 0.7,
        clearcoat: 0.2,
        clearcoatRoughness: 0.25,
        envMapIntensity: 1.35,
      }),
      Polished: new THREE.MeshPhysicalMaterial({
        color: "#eef1f4",
        metalness: 1,
        roughness: 0.1,
        envMapIntensity: 1.6,
      }),
      Seat: new THREE.MeshStandardMaterial({
        color: "#ffffff",
        map: seatShade(),
        metalness: 0.3,
        roughness: 0.8,
        envMapIntensity: 0.4,
      }),
      Dark: MAT.recess,
      Glow: new THREE.MeshPhysicalMaterial({
        color: "#9fdfff",
        emissive: "#36c6ff",
        emissiveIntensity: 2.4,
        roughness: 0.2,
        transparent: true,
        opacity: 0.9,
      }),
    }),
    [],
  );
  useEffect(() => {
    scene.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      node.castShadow = node.receiveShadow = true;
      const name = (node.material as THREE.Material).name;
      const key = node.name.startsWith("Seat_") ? "Seat" : name;
      if (key in materials) {
        node.material = materials[key as keyof typeof materials];
        if (key === "Glow") node.castShadow = false;
      }
    });
  }, [scene, materials]);
  return <primitive object={scene} />;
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
  color: "#ece6d8",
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
  const noise = Array.from({ length: rings }, () => 150 + rand() * 60);
  for (let y = 0; y < 1024; y++) {
    for (let x = 0; x < 1024; x++) {
      const dx = x - 512;
      const dy = y - 512;
      const radius = Math.sqrt(dx * dx + dy * dy);
      const index = Math.min(rings - 1, Math.floor((radius / 512) * rings));
      const angle = Math.atan2(dy, dx);
      const streak = 6 * Math.sin(angle * 96 + radius * 0.08);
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
