import * as THREE from "three";

export type Vec3 = [number, number, number];
export type Euler3 = [number, number, number];

type CanvasOptions = {
  srgb?: boolean;
  repeat?: [number, number];
  anisotropy?: number;
};

const textureCache = new Map<string, THREE.Texture>();

export function canvasTexture(
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  options: CanvasOptions = {},
) {
  const cached = textureCache.get(key);
  if (cached) return cached;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  draw(ctx, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = options.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  if (options.repeat) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(options.repeat[0], options.repeat[1]);
  }
  texture.anisotropy = options.anisotropy ?? 8;
  texture.needsUpdate = true;
  textureCache.set(key, texture);
  return texture;
}

/* ------------------------------------------------------------------ */
/* 程序化纹理                                                          */
/* ------------------------------------------------------------------ */

/** 横向拉丝粗糙度图：亮=粗糙，暗=光滑，用来切出方向性高光 */
function brushedRoughnessMap() {
  return canvasTexture(
    "brushed-roughness",
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = "rgb(168,168,168)";
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 5200; i += 1) {
        const y = Math.random() * h;
        const x = Math.random() * w;
        const len = 60 + Math.random() * (w * 0.85);
        const tone = 96 + Math.floor(Math.random() * 122);
        const alpha = 0.07 + Math.random() * 0.28;
        ctx.strokeStyle = `rgba(${tone},${tone},${tone},${alpha})`;
        ctx.lineWidth = Math.random() < 0.82 ? 1 : 1.7;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + len, y + (Math.random() - 0.5) * 1.1);
        ctx.stroke();
      }
      // 少量亮/暗长划痕，打破均匀感
      for (let i = 0; i < 26; i += 1) {
        const y = Math.random() * h;
        const x = Math.random() * w;
        const len = 160 + Math.random() * 320;
        const tone = Math.random() < 0.5 ? 228 : 86;
        ctx.strokeStyle = `rgba(${tone},${tone},${tone},0.2)`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + len, y);
        ctx.stroke();
      }
    },
    { srgb: false, repeat: [3, 3] },
  );
}

/** 喷砂颗粒粗糙度图：细碎噪点 */
function beadBlastMap() {
  return canvasTexture(
    "bead-blast",
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = "rgb(150,150,150)";
      ctx.fillRect(0, 0, w, h);
      const image = ctx.getImageData(0, 0, w, h);
      for (let i = 0; i < image.data.length; i += 4) {
        const n = 150 + Math.floor((Math.random() - 0.5) * 70);
        image.data[i] = n;
        image.data[i + 1] = n;
        image.data[i + 2] = n;
      }
      ctx.putImageData(image, 0, 0);
    },
    { srgb: false, repeat: [4, 4] },
  );
}

export function getBrushedRoughness() {
  return brushedRoughnessMap() ?? undefined;
}

export function getBeadBlast() {
  return beadBlastMap() ?? undefined;
}

/** 芯片基板：深紫黑阻焊 + 细金线 */
export function chipBoardTexture() {
  return canvasTexture("chip-board", 512, 512, (ctx, w, h) => {
    ctx.fillStyle = "#1a1826";
    ctx.fillRect(0, 0, w, h);
    // 焊盘网格
    ctx.fillStyle = "rgba(196,164,96,0.28)";
    for (let y = 24; y < h - 16; y += 28) {
      for (let x = 24; x < w - 16; x += 28) {
        ctx.fillRect(x, y, 4, 4);
      }
    }
    // 走线
    ctx.strokeStyle = "rgba(205,173,104,0.55)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 44; i += 1) {
      const horizontal = Math.random() < 0.5;
      const start = 30 + Math.floor(Math.random() * 14) * 32;
      const span = 60 + Math.random() * 240;
      ctx.beginPath();
      if (horizontal) {
        const y0 = start;
        const x0 = 30 + Math.random() * 120;
        ctx.moveTo(x0, y0);
        ctx.lineTo(x0 + span * 0.4, y0);
        ctx.lineTo(x0 + span * 0.55, y0 + (Math.random() < 0.5 ? 32 : -32));
        ctx.lineTo(Math.min(w - 24, x0 + span), y0 + (Math.random() < 0.5 ? 32 : -32));
      } else {
        const x0 = start;
        const y0 = 30 + Math.random() * 120;
        ctx.moveTo(x0, y0);
        ctx.lineTo(x0, y0 + span * 0.4);
        ctx.lineTo(x0 + (Math.random() < 0.5 ? 32 : -32), y0 + span * 0.55);
        ctx.lineTo(x0 + (Math.random() < 0.5 ? 32 : -32), Math.min(h - 24, y0 + span));
      }
      ctx.stroke();
    }
    // 四角定位标记
    ctx.strokeStyle = "rgba(225,196,128,0.75)";
    ctx.lineWidth = 3;
    const m = 26;
    const arm = 34;
    for (const [cx, cy, sx, sy] of [
      [m, m, 1, 1],
      [w - m, m, -1, 1],
      [m, h - m, 1, -1],
      [w - m, h - m, -1, -1],
    ]) {
      ctx.beginPath();
      ctx.moveTo(cx + sx * arm, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + sy * arm);
      ctx.stroke();
    }
  });
}

const plateTextCache = new Map<string, THREE.Texture>();

/** 前缀铭牌：拉丝底 + 强调色色条 + 等宽编号 */
export function nameplateTexture(code: string, title: string, accent: string) {
  const key = `${code}|${title}|${accent}`;
  const cached = plateTextCache.get(key);
  if (cached) return cached;
  const texture = canvasTexture(`nameplate-${key}`, 512, 128, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, "#f3f4f6");
    bg.addColorStop(0.5, "#e4e6e9");
    bg.addColorStop(1, "#d4d8dd");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    // 拉丝横纹
    for (let i = 0; i < 90; i += 1) {
      const y = Math.random() * h;
      ctx.strokeStyle = `rgba(255,255,255,${0.05 + Math.random() * 0.12})`;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.strokeStyle = "#9aa2ad";
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.fillStyle = accent;
    ctx.fillRect(18, 20, 14, h - 40);
    ctx.fillStyle = "#f7f8f9";
    ctx.fillRect(0, 0, w, 4);
    ctx.fillStyle = "#4f5763";
    ctx.textBaseline = "middle";
    ctx.font = "700 30px Consolas, 'Courier New', monospace";
    ctx.textAlign = "right";
    ctx.fillText(code, w - 18, h / 2 + 1);
    const codeWidth = ctx.measureText(code).width;
    ctx.textAlign = "left";
    ctx.fillStyle = "#161b22";
    let size = 80;
    const text = title.toUpperCase();
    const available = w - 54 - codeWidth - 44;
    ctx.font = `600 ${size}px 'Segoe UI', 'Microsoft YaHei', Arial, sans-serif`;
    while (size > 24 && ctx.measureText(text).width > available) {
      size -= 2;
      ctx.font = `600 ${size}px 'Segoe UI', 'Microsoft YaHei', Arial, sans-serif`;
    }
    ctx.fillText(text, 54, h / 2 + 2);
  });
  if (texture) plateTextCache.set(key, texture);
  return texture;
}

const decalCache = new Map<string, THREE.Texture>();

/** 透明底丝印 / 激光刻字 */
export function decalTexture(key: string, lines: string[], color = "#30363f", align: "left" | "center" = "left") {
  const cacheKey = `${key}|${color}|${align}`;
  const cached = decalCache.get(cacheKey);
  if (cached) return cached;
  const texture = canvasTexture(`decal-${cacheKey}`, 512, 160, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = color;
    ctx.textBaseline = "middle";
    const total = lines.length;
    lines.forEach((line, index) => {
      ctx.font =
        index === 0
          ? "600 52px 'Segoe UI', 'Microsoft YaHei', Arial, sans-serif"
          : "600 30px Consolas, 'Courier New', monospace";
      ctx.textAlign = align;
      const x = align === "center" ? w / 2 : 16;
      const y = 44 + (index * (h - 60)) / Math.max(1, total - (total > 1 ? 0.35 : 0));
      ctx.fillText(line, x, total > 1 ? y + index * 4 : h / 2 + 2);
    });
  });
  if (texture) decalCache.set(cacheKey, texture);
  return texture;
}

/** 终端屏幕：深色玻璃 + 行文本 + 色块光标 */
export function terminalTexture() {
  return canvasTexture("terminal-screen", 640, 384, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, "#0b1322");
    bg.addColorStop(1, "#070c16");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    // 标题栏
    ctx.fillStyle = "rgba(125, 190, 255, 0.14)";
    ctx.fillRect(0, 0, w, 34);
    ctx.fillStyle = "#8fc7ff";
    ctx.beginPath();
    ctx.arc(22, 17, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = "600 16px Consolas, 'Courier New', monospace";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#9fb6d4";
    ctx.fillText("HOST TERMINAL  /  tty0", 40, 18);

    const rows: Array<[string, string]> = [
      ["#6ee7b7", "> boot studio.host"],
      ["#9fb3c8", "  mount session.log  ok"],
      ["#9fb3c8", "  load  context       ok"],
      ["#9fb3c8", "  load  tools         ok"],
      ["#f6c36b", "  permission  ask"],
      ["#9fb3c8", "  loop  react-loop    ok"],
      ["#9fb3c8", "  model mock-model    ok"],
      ["#6ee7b7", "> run task --follow"],
      ["#e6edf7", "  awaiting model..."],
    ];
    rows.forEach(([color, text], index) => {
      ctx.fillStyle = color;
      ctx.font = "500 21px Consolas, 'Courier New', monospace";
      ctx.fillText(text, 26, 68 + index * 32);
    });
  });
}

/* ------------------------------------------------------------------ */
/* 材质体系：浅色精密仪器                                               */
/* ------------------------------------------------------------------ */

const phys = (params: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial(params);
const std = (params: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(params);

export const MAT = {
  /** 浅灰白喷砂壳体（陶瓷漆 / 阳极本色） */
  shell: phys({
    color: "#dcdfe4",
    metalness: 0.32,
    roughness: 0.46,
    roughnessMap: getBeadBlast(),
    clearcoat: 0.16,
    clearcoatRoughness: 0.45,
    envMapIntensity: 0.85,
  }),
  /** 冷灰壳体 */
  shellCool: phys({
    color: "#aeb5be",
    metalness: 0.72,
    roughness: 0.4,
    roughnessMap: getBeadBlast(),
    clearcoat: 0.08,
    clearcoatRoughness: 0.4,
    envMapIntensity: 1.0,
  }),
  /** 珠光白陶瓷 */
  ceramic: phys({
    color: "#eef0f2",
    metalness: 0.06,
    roughness: 0.34,
    clearcoat: 0.4,
    clearcoatRoughness: 0.28,
    envMapIntensity: 0.85,
  }),
  /** 喷砂铝（中等亮度） */
  silver: phys({
    color: "#a2a9b2",
    metalness: 1,
    roughness: 0.3,
    roughnessMap: getBeadBlast(),
    envMapIntensity: 1.15,
  }),
  /** 横向拉丝不锈钢 */
  brushed: phys({
    color: "#c5cdd6",
    metalness: 0.9,
    roughness: 0.82,
    roughnessMap: getBrushedRoughness(),
    anisotropy: 0.55,
    envMapIntensity: 1.25,
  }),
  /** 镜面铬 / 抛光钢 */
  chrome: phys({
    color: "#e2e6ea",
    metalness: 1,
    roughness: 0.06,
    envMapIntensity: 1.65,
  }),
  /** 石墨色阳极铝 */
  gunmetal: phys({
    color: "#384253",
    metalness: 0.81,
    roughness: 0.38,
    roughnessMap: getBeadBlast(),
    envMapIntensity: 1.0,
  }),
  /** 黑化钢 / 暗腔 */
  blackMetal: phys({
    color: "#13161b",
    metalness: 0.82,
    roughness: 0.46,
    envMapIntensity: 0.75,
  }),
  /** 深色凹槽、阴影缝 */
  recess: std({
    color: "#1b1f25",
    metalness: 0.4,
    roughness: 0.66,
    envMapIntensity: 0.4,
  }),
  /** 橡胶 / 防滑垫 */
  rubber: std({
    color: "#1c1f24",
    metalness: 0.02,
    roughness: 0.94,
  }),
  /** 黄铜 */
  brass: phys({
    color: "#c08f3f",
    metalness: 1,
    roughness: 0.24,
    envMapIntensity: 1.35,
  }),
  /** 紫铜线圈 */
  copper: phys({
    color: "#b56f48",
    metalness: 1,
    roughness: 0.3,
    envMapIntensity: 1.2,
  }),
  /** 镀金触点 / 针脚 */
  gold: phys({
    color: "#d0a142",
    metalness: 1,
    roughness: 0.19,
    envMapIntensity: 1.4,
  }),
  /** 贴片元件本体 */
  smd: std({
    color: "#8f7c5c",
    metalness: 0.12,
    roughness: 0.62,
  }),
  /** 键盘颗粒键帽（浅灰、低金属感） */
  keycap: phys({
    color: "#b9bec6",
    metalness: 0.14,
    roughness: 0.56,
    clearcoat: 0.12,
    clearcoatRoughness: 0.4,
    envMapIntensity: 0.8,
  }),
  /** 线缆护套 */
  conduit: phys({
    color: "#8b95a1",
    metalness: 0.82,
    roughness: 0.44,
    roughnessMap: getBeadBlast(),
    envMapIntensity: 0.9,
  }),
} as const;

const glassCache = new Map<string, THREE.MeshPhysicalMaterial>();

/** 透明玻璃（蓝宝石 / 玻璃薄片） */
export function glassMaterial(color: string, opacity: number, options: { flatShading?: boolean } = {}) {
  const key = `${color}|${opacity}|${options.flatShading ? "f" : "s"}`;
  const cached = glassCache.get(key);
  if (cached) return cached;
  const material = phys({
    color,
    metalness: 0.04,
    roughness: 0.025,
    clearcoat: 1,
    clearcoatRoughness: 0.02,
    transparent: true,
    opacity,
    envMapIntensity: 2.1,
    depthWrite: false,
    side: THREE.DoubleSide,
    flatShading: options.flatShading ?? false,
    ior: 1.52,
    reflectivity: 0.9,
  });
  glassCache.set(key, material);
  return material;
}

const lampCache = new Map<string, THREE.MeshBasicMaterial>();

/** HDR 自发光灯珠 / 灯带（交给 Bloom 出光晕） */
export function lampMaterial(hex: string, boost = 2.2, whiten = 0.22) {
  const key = `${hex}|${boost}|${whiten}`;
  const cached = lampCache.get(key);
  if (cached) return cached;
  const color = new THREE.Color(hex);
  color.lerp(new THREE.Color("#ffffff"), whiten);
  color.multiplyScalar(boost);
  const material = new THREE.MeshBasicMaterial({ color, toneMapped: false });
  lampCache.set(key, material);
  return material;
}

const accentCache = new Map<string, AccentSet>();

export type AccentSet = {
  /** 阳极氧化强调色（深、金属） */
  anodized: THREE.MeshPhysicalMaterial;
  /** 涂装强调色（稍亮、半金属） */
  painted: THREE.MeshPhysicalMaterial;
  /** 深色强调 */
  deep: THREE.MeshPhysicalMaterial;
  /** 发光材质 */
  lamp: THREE.MeshBasicMaterial;
  /** 淡色高光 */
  pale: THREE.Color;
};

/** 由模块强调色派生一组配套材质 */
export function accentMaterials(accent: string): AccentSet {
  const cached = accentCache.get(accent);
  if (cached) return cached;
  const base = new THREE.Color(accent);
  const ink = new THREE.Color("#141922");
  const set: AccentSet = {
    anodized: phys({
      color: base.clone().lerp(ink, 0.2),
      metalness: 0.92,
      roughness: 0.34,
      roughnessMap: getBeadBlast(),
      envMapIntensity: 1.1,
    }),
    painted: phys({
      color: base.clone().lerp(new THREE.Color("#ffffff"), 0.04),
      metalness: 0.42,
      roughness: 0.34,
      clearcoat: 0.45,
      clearcoatRoughness: 0.25,
      envMapIntensity: 0.95,
    }),
    deep: phys({
      color: base.clone().lerp(ink, 0.62),
      metalness: 0.84,
      roughness: 0.4,
      envMapIntensity: 0.95,
    }),
    lamp: lampMaterial(accent, 2.1, 0.2),
    pale: base.clone().lerp(new THREE.Color("#ffffff"), 0.8),
  };
  accentCache.set(accent, set);
  return set;
}

export function glowTexture(hex: string) {
  return canvasTexture(`glow-${hex}`, 256, 256, (ctx, w, h) => {
    const c = new THREE.Color(hex);
    const r = Math.round(c.r * 255);
    const g = Math.round(c.g * 255);
    const b = Math.round(c.b * 255);
    const gradient = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
    gradient.addColorStop(0, `rgba(${r},${g},${b},0.85)`);
    gradient.addColorStop(0.45, `rgba(${r},${g},${b},0.3)`);
    gradient.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
  });
}
