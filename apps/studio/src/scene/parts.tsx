import { useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { MAT, lampMaterial, type Euler3, type Vec3 } from "./materials.ts";

/* ------------------------------------------------------------------ */
/* 机加工几何                                                          */
/* ------------------------------------------------------------------ */

export function roundedRectPath(
  path: THREE.Path,
  w: number,
  h: number,
  r: number,
  cx = 0,
  cy = 0,
) {
  const rr = Math.max(0.0005, Math.min(r, Math.min(w, h) / 2 - 0.0005));
  const x = cx - w / 2;
  const y = cy - h / 2;
  path.moveTo(x + rr, y);
  path.lineTo(x + w - rr, y);
  path.lineTo(x + w, y + rr);
  path.lineTo(x + w, y + h - rr);
  path.lineTo(x + w - rr, y + h);
  path.lineTo(x + rr, y + h);
  path.lineTo(x, y + h - rr);
  path.lineTo(x, y + rr);
  path.closePath();
}

/** 单段倒角拉伸：硬边 45° 小倒角，模拟铣削 / 车削边缘 */
export function extrudeGeometry(shape: THREE.Shape, depth: number, chamfer = 0.012, curveSegments = 14) {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    steps: 1,
    bevelEnabled: chamfer > 0,
    bevelThickness: chamfer,
    bevelSize: chamfer,
    bevelSegments: 1,
    curveSegments,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

export type PlateHole = { w: number; h: number; x?: number; y?: number; r?: number };

/** 倒角平板：XY 平面内 w×h，厚度沿 Z，原点居中 */
export function plateGeometry(
  w: number,
  h: number,
  depth: number,
  corner = 0.035,
  chamfer = 0.012,
  holes: PlateHole[] = [],
) {
  const shape = new THREE.Shape();
  roundedRectPath(shape, w - chamfer * 2, h - chamfer * 2, Math.max(0.003, corner - chamfer));
  for (const hole of holes) {
    const path = new THREE.Path();
    roundedRectPath(
      path,
      hole.w,
      hole.h,
      hole.r ?? 0.02,
      hole.x ?? 0,
      hole.y ?? 0,
    );
    shape.holes.push(path);
  }
  return extrudeGeometry(shape, depth, chamfer);
}

/** 带镂空窗口的框板 */
export function framePlateGeometry(
  w: number,
  h: number,
  border: number,
  depth: number,
  corner = 0.05,
  chamfer = 0.012,
) {
  return plateGeometry(w, h, depth, corner, chamfer, [
    { w: w - border * 2 + chamfer * 2, h: h - border * 2 + chamfer * 2, r: Math.max(0.01, corner - border * 0.5) },
  ]);
}

/** 格栅板：在平板上开一排竖向长圆槽（真实镂空 + 倒角） */
export function grilleGeometry(
  w: number,
  h: number,
  slots: number,
  depth: number,
  corner = 0.03,
  chamfer = 0.008,
) {
  const margin = Math.max(0.035, w * 0.07);
  const usable = w - margin * 2;
  const pitch = usable / slots;
  const slotW = pitch * 0.46;
  const holeW = Math.min(slotW, pitch * 0.5);
  const slotH = h * 0.62;
  const holes: PlateHole[] = [];
  for (let i = 0; i < slots; i += 1) {
    const cx = -usable / 2 + pitch * (i + 0.5);
    holes.push({ w: Math.max(0.012, holeW - chamfer), h: slotH, x: cx, r: holeW / 2 });
  }
  return plateGeometry(w, h, depth, corner, chamfer, holes);
}

/** 车削回转体：profile 为 [半径, 高度]，自下而上 */
export function turnedGeometry(profile: Array<[number, number]>, segments = 56) {
  const points = profile.map(([radius, y]) => new THREE.Vector2(Math.max(0, radius), y));
  return new THREE.LatheGeometry(points, segments);
}

export function gearGeometry(
  radius: number,
  teeth: number,
  toothDepth: number,
  depth: number,
  bore = 0.3,
  chamfer = 0.006,
) {
  const shape = new THREE.Shape();
  const inner = radius - toothDepth;
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i += 1) {
    const a = i * step;
    const pts: Array<[number, number]> = [
      [a, inner],
      [a + step * 0.14, radius],
      [a + step * 0.36, radius],
      [a + step * 0.5, inner],
    ];
    pts.forEach(([ang, r], j) => {
      const x = Math.cos(ang) * r;
      const y = Math.sin(ang) * r;
      if (i === 0 && j === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    });
  }
  shape.closePath();
  if (bore > 0) {
    const hole = new THREE.Path();
    hole.absarc(0, 0, radius * bore, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }
  return extrudeGeometry(shape, depth, chamfer, 4);
}

export function hexPrismGeometry(radius: number, depth: number, chamfer = 0.004) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 6; i += 1) {
    const angle = (Math.PI * 2 * i) / 6;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return extrudeGeometry(shape, depth, chamfer, 1);
}

/* ------------------------------------------------------------------ */
/* 批量实例化                                                          */
/* ------------------------------------------------------------------ */

export type InstanceItem = { p: Vec3; r?: Euler3; s?: number | Vec3 };

export function Instanced({
  geometry,
  material,
  items,
  castShadow = true,
  receiveShadow = true,
}: {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  items: InstanceItem[];
  castShadow?: boolean;
  receiveShadow?: boolean;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    items.forEach((item, index) => {
      dummy.position.set(item.p[0], item.p[1], item.p[2]);
      const rotation = item.r ?? [0, 0, 0];
      dummy.rotation.set(rotation[0], rotation[1], rotation[2]);
      const scale = item.s ?? 1;
      if (typeof scale === "number") dummy.scale.setScalar(scale);
      else dummy.scale.set(scale[0], scale[1], scale[2]);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [items]);
  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, Math.max(1, items.length)]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
    />
  );
}

/* ------------------------------------------------------------------ */
/* 内六角圆柱头螺钉                                                     */
/* ------------------------------------------------------------------ */

const BOLT_HEAD = turnedGeometry(
  [
    [0.046, 0],
    [0.055, 0.008],
    [0.055, 0.03],
    [0.043, 0.042],
    [0, 0.042],
  ],
  18,
);
const BOLT_SOCKET = hexPrismGeometry(0.025, 0.01, 0.001).translate(0, 0.037, 0);

export const FACE_ROT = {
  up: [0, 0, 0] as Euler3,
  front: [Math.PI / 2, 0, 0] as Euler3,
  back: [-Math.PI / 2, 0, 0] as Euler3,
  right: [0, 0, -Math.PI / 2] as Euler3,
  left: [0, 0, Math.PI / 2] as Euler3,
};

/** 一组内六角螺钉（头 + 六角窝，两次 draw call） */
export function BoltSet({
  items,
  material = MAT.silver,
}: {
  items: InstanceItem[];
  material?: THREE.Material;
}) {
  return (
    <>
      <Instanced geometry={BOLT_HEAD} material={material} items={items} />
      <Instanced geometry={BOLT_SOCKET} material={MAT.blackMetal} items={items} castShadow={false} />
    </>
  );
}

/** 沿圆周排布的螺钉 */
export function RingBolts({
  radius,
  y,
  count,
  phase = 0,
  scale = 1,
  material = MAT.silver,
}: {
  radius: number;
  y: number;
  count: number;
  phase?: number;
  scale?: number;
  material?: THREE.Material;
}) {
  const items = useMemo<InstanceItem[]>(
    () =>
      Array.from({ length: count }, (_, i) => {
        const angle = phase + (i * Math.PI * 2) / count;
        return { p: [Math.cos(angle) * radius, y, Math.sin(angle) * radius], s: scale };
      }),
    [radius, y, count, phase, scale],
  );
  return <BoltSet items={items} material={material} />;
}

/* ------------------------------------------------------------------ */
/* 其他小零件                                                          */
/* ------------------------------------------------------------------ */

/** 指示灯：金属圈 + 发光透镜 */
export function Led({
  position,
  color,
  boost = 2.4,
  radius = 0.026,
  rotation = [0, 0, 0],
  material,
}: {
  position: Vec3;
  color?: string;
  boost?: number;
  radius?: number;
  rotation?: Euler3;
  material?: THREE.Material;
}) {
  const lens = material ?? (color ? lampMaterial(color, boost, 0.3) : MAT.ceramic);
  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, 0.006, 0]} material={MAT.gunmetal}>
        <cylinderGeometry args={[radius * 1.55, radius * 1.75, 0.018, 20]} />
      </mesh>
      <mesh position={[0, 0.018, 0]} material={lens}>
        <sphereGeometry args={[radius, 16, 10]} />
      </mesh>
    </group>
  );
}

/** 散热鳍片阵列：沿 X 排布的薄片，底面在 y=0 */
export function HeatSink({
  count,
  height,
  depth,
  width,
  material = MAT.silver,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
}: {
  count: number;
  height: number;
  depth: number;
  width: number;
  material?: THREE.Material;
  position?: Vec3;
  rotation?: Euler3;
}) {
  const geometry = useMemo(() => {
    const geo = new THREE.BoxGeometry(0.02, height, depth);
    geo.translate(0, height / 2, 0);
    return geo;
  }, [height, depth]);
  const items = useMemo<InstanceItem[]>(() => {
    const pitch = width / Math.max(1, count - 1);
    return Array.from({ length: count }, (_, i) => ({
      p: [-width / 2 + i * pitch, 0, 0],
    }));
  }, [count, width]);
  return (
    <group position={position} rotation={rotation}>
      <Instanced geometry={geometry} material={material} items={items} />
    </group>
  );
}

/** 贴片元件条：沿 X 等距排列的小长方体 */
export function SmdRow({
  count,
  spacing,
  size = [0.06, 0.028, 0.034],
  material = MAT.smd,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
}: {
  count: number;
  spacing: number;
  size?: Vec3;
  material?: THREE.Material;
  position?: Vec3;
  rotation?: Euler3;
}) {
  const geometry = useMemo(() => new THREE.BoxGeometry(size[0], size[1], size[2]), [size[0], size[1], size[2]]);
  const items = useMemo<InstanceItem[]>(
    () =>
      Array.from({ length: count }, (_, i) => ({
        p: [(i - (count - 1) / 2) * spacing, 0, 0],
      })),
    [count, spacing],
  );
  return (
    <group position={position} rotation={rotation}>
      <Instanced geometry={geometry} material={material} items={items} />
    </group>
  );
}

/** 刻度线：沿圆周或直线排列的小刻线 */
export function TickRing({
  radius,
  y,
  count,
  length = 0.055,
  width = 0.012,
  material = MAT.gunmetal,
  longEvery = 0,
}: {
  radius: number;
  y: number;
  count: number;
  length?: number;
  width?: number;
  material?: THREE.Material;
  longEvery?: number;
}) {
  const geometry = useMemo(() => {
    const geo = new THREE.BoxGeometry(length, 0.006, width);
    geo.translate(length / 2, 0, 0);
    return geo;
  }, [length, width]);
  const items = useMemo<InstanceItem[]>(
    () =>
      Array.from({ length: count }, (_, i) => {
        const angle = (i * Math.PI * 2) / count;
        const long = longEvery > 0 && i % longEvery === 0;
        return {
          p: [Math.cos(angle) * radius, y, Math.sin(angle) * radius],
          r: [0, -angle, 0] as Euler3,
          s: long ? ([1.55, 1, 1.2] as Vec3) : 1,
        };
      }),
    [radius, y, count, longEvery],
  );
  return <Instanced geometry={geometry} material={material} items={items} castShadow={false} />;
}

/** 一根软管 / 线缆 */
export function Cable({
  points,
  radius = 0.032,
  material = MAT.rubber,
  segments = 40,
}: {
  points: Vec3[];
  radius?: number;
  material?: THREE.Material;
  segments?: number;
}) {
  const geometry = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    return new THREE.TubeGeometry(curve, segments, radius, 12, false);
  }, [points, radius, segments]);
  return <mesh geometry={geometry} material={material} castShadow />;
}

export type { RefObject };
