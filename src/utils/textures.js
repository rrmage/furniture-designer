import * as THREE from 'three';
import { TEXTURES } from './primitives';

// Procedural material maps generated on a 2D canvas and cached per material name.
// The maps are mostly white with darker/lighter details so that the material
// color (meshStandardMaterial.color) tints them.

const textureCache = new Map();

function hashString(str) {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mulberry32(seed) {
  let a = seed;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const fillBase = (ctx, size, color = '#ffffff') => {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, size, size);
};

function drawWood(ctx, size, rand) {
  fillBase(ctx, size);

  // Long wavy grain lines
  for (let i = 0; i < 80; i++) {
    const y = rand() * size;
    const amp = 1 + rand() * 4;
    const freq = 0.008 + rand() * 0.035;
    const phase = rand() * Math.PI * 2;
    ctx.beginPath();
    for (let x = 0; x <= size; x += 4) {
      const yy = y
        + Math.sin(x * freq + phase) * amp
        + Math.sin(x * freq * 2.7 + phase * 1.3) * amp * 0.35;
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.strokeStyle = `rgba(0,0,0,${(0.035 + rand() * 0.11).toFixed(3)})`;
    ctx.lineWidth = 0.5 + rand() * 1.8;
    ctx.stroke();
  }

  // Knots
  const knots = 1 + Math.floor(rand() * 2);
  for (let k = 0; k < knots; k++) {
    const cx = rand() * size;
    const cy = rand() * size;
    for (let r = 3; r < 18; r += 3) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 1.9, r * 0.75, rand() * 0.5, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(0,0,0,${(0.08 + rand() * 0.09).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  // Fine pores
  for (let i = 0; i < 700; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle = `rgba(0,0,0,${(0.03 + rand() * 0.07).toFixed(3)})`;
    ctx.fillRect(x, y, 1, 1 + rand() * 2);
  }
}

function drawBrushed(ctx, size, rand) {
  fillBase(ctx, size);
  for (let i = 0; i < 520; i++) {
    const y = rand() * size;
    const x0 = rand() * size * 0.5;
    const len = size * (0.3 + rand() * 0.7);
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x0 + len, y + (rand() - 0.5) * 1.2);
    ctx.strokeStyle = `rgba(0,0,0,${(0.025 + rand() * 0.085).toFixed(3)})`;
    ctx.lineWidth = 0.4 + rand() * 1.1;
    ctx.stroke();
  }
  // Soft horizontal sheen
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, 'rgba(0,0,0,0.05)');
  grad.addColorStop(0.45, 'rgba(0,0,0,0)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.06)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
}

function drawPolished(ctx, size, rand) {
  fillBase(ctx, size);
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, 'rgba(0,0,0,0.10)');
  grad.addColorStop(0.28, 'rgba(0,0,0,0)');
  grad.addColorStop(0.5, 'rgba(0,0,0,0.045)');
  grad.addColorStop(0.72, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.09)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 60; i++) {
    const y = rand() * size;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y + (rand() - 0.5) * 6);
    ctx.strokeStyle = `rgba(0,0,0,${(0.015 + rand() * 0.035).toFixed(3)})`;
    ctx.lineWidth = 0.5 + rand() * 1;
    ctx.stroke();
  }
}

function drawMetal(ctx, size, rand) {
  fillBase(ctx, size);
  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = `rgba(0,0,0,${(0.02 + rand() * 0.07).toFixed(3)})`;
    const r = 0.3 + rand() * 1.2;
    ctx.fillRect(rand() * size, rand() * size, r, r);
  }
  for (let i = 0; i < 120; i++) {
    const y = rand() * size;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y + (rand() - 0.5) * 3);
    ctx.strokeStyle = `rgba(0,0,0,${(0.02 + rand() * 0.05).toFixed(3)})`;
    ctx.lineWidth = 0.5 + rand();
    ctx.stroke();
  }
}

function drawFabric(ctx, size, rand) {
  fillBase(ctx, size);
  const step = 6;

  // Vertical threads
  for (let x = 0; x < size; x += step) {
    ctx.fillStyle = `rgba(0,0,0,${(0.045 + rand() * 0.045).toFixed(3)})`;
    ctx.fillRect(x, 0, 1.6, size);
  }
  // Horizontal threads
  for (let y = 0; y < size; y += step) {
    ctx.fillStyle = `rgba(0,0,0,${(0.035 + rand() * 0.04).toFixed(3)})`;
    ctx.fillRect(0, y, size, 1.4);
  }
  // Short highlights at intersections
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      if (rand() > 0.5) {
        const ox = (y / step) % 2 === 0 ? 0 : step / 2;
        ctx.fillStyle = `rgba(255,255,255,${(0.18 + rand() * 0.22).toFixed(3)})`;
        ctx.fillRect(x + ox + 1, y + 1, 2.4, 2.4);
      }
    }
  }
  // Slight fuzzy noise
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = `rgba(0,0,0,${(0.02 + rand() * 0.04).toFixed(3)})`;
    ctx.fillRect(rand() * size, rand() * size, 1, 1);
  }
}

function drawLeather(ctx, size, rand) {
  fillBase(ctx, '#fbfbfb');

  // Pebbled grain: many small irregular ellipses
  for (let i = 0; i < 520; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rx = 2 + rand() * 7;
    const ry = 1.5 + rand() * 5;
    const rot = rand() * Math.PI;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(0,0,0,${(0.03 + rand() * 0.07).toFixed(3)})`;
    ctx.lineWidth = 0.5 + rand() * 0.9;
    ctx.stroke();

    if (rand() > 0.6) {
      ctx.fillStyle = `rgba(0,0,0,${(0.015 + rand() * 0.03).toFixed(3)})`;
      ctx.fill();
    }
  }

  // Creases
  for (let i = 0; i < 28; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(
      x + (rand() - 0.5) * 60, y + (rand() - 0.5) * 60,
      x + (rand() - 0.5) * 80, y + (rand() - 0.5) * 80,
      x + (rand() - 0.5) * 100, y + (rand() - 0.5) * 100
    );
    ctx.strokeStyle = `rgba(0,0,0,${(0.05 + rand() * 0.07).toFixed(3)})`;
    ctx.lineWidth = 0.8 + rand() * 1.4;
    ctx.stroke();
  }
}

function drawSmooth(ctx, size, rand) {
  fillBase(ctx, size);
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = `rgba(0,0,0,${(0.008 + rand() * 0.018).toFixed(3)})`;
    ctx.fillRect(rand() * size, rand() * size, 1, 1);
  }
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, 'rgba(0,0,0,0.03)');
  grad.addColorStop(0.5, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.045)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
}

function drawGlass(ctx, size, rand) {
  fillBase(ctx, size);
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, 'rgba(0,0,0,0.05)');
  grad.addColorStop(0.3, 'rgba(0,0,0,0)');
  grad.addColorStop(0.5, 'rgba(0,0,0,0.06)');
  grad.addColorStop(0.62, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.05)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 6; i++) {
    const offset = rand() * size;
    const width = 10 + rand() * 34;
    ctx.save();
    ctx.translate(size / 2, size / 2);
    ctx.rotate(-Math.PI / 4);
    ctx.fillStyle = `rgba(0,0,0,${(0.025 + rand() * 0.035).toFixed(3)})`;
    ctx.fillRect(-size, offset - width / 2, size * 2, width);
    ctx.restore();
  }
}

function drawMarble(ctx, size, rand) {
  fillBase(ctx, size);

  // Soft wide clouds
  for (let i = 0; i < 14; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 20 + rand() * 50;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(0,0,0,${(0.025 + rand() * 0.035).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Veins
  const drawVein = (width, alpha, branch) => {
    let x = rand() * size;
    let y = rand() * size * 0.4 + (rand() > 0.5 ? size * 0.5 : 0);
    ctx.beginPath();
    ctx.moveTo(x, y);
    let dir = rand() * Math.PI * 2;
    const steps = 5 + Math.floor(rand() * 5);
    for (let s = 0; s < steps; s++) {
      const nx = x + Math.cos(dir) * (18 + rand() * 40);
      const ny = y + Math.sin(dir) * (18 + rand() * 40);
      const cx = (x + nx) / 2 + (rand() - 0.5) * 34;
      const cy = (y + ny) / 2 + (rand() - 0.5) * 34;
      ctx.quadraticCurveTo(cx, cy, nx, ny);
      x = nx;
      y = ny;
      dir += (rand() - 0.5) * 1.2;
    }
    ctx.strokeStyle = `rgba(0,0,0,${alpha})`;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.stroke();

    if (branch) {
      const bx = x;
      const by = y;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(
        bx + (rand() - 0.5) * 80, by + (rand() - 0.5) * 80,
        bx + (rand() - 0.5) * 120, by + (rand() - 0.5) * 120
      );
      ctx.lineWidth = width * 0.6;
      ctx.stroke();
    }
  };

  for (let i = 0; i < 5; i++) drawVein(4 + rand() * 5, 0.035 + rand() * 0.03, false);
  for (let i = 0; i < 9; i++) drawVein(0.6 + rand() * 1.6, 0.12 + rand() * 0.16, rand() > 0.35);
}

function drawGranite(ctx, size, rand) {
  fillBase(ctx, '#f2f2f2');

  // Light mineral flecks
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = `rgba(255,255,255,${(0.35 + rand() * 0.5).toFixed(3)})`;
    const r = 0.6 + rand() * 2.2;
    ctx.beginPath();
    ctx.arc(rand() * size, rand() * size, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Dark mineral flecks
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = `rgba(0,0,0,${(0.08 + rand() * 0.3).toFixed(3)})`;
    const r = 0.5 + rand() * 2.5;
    ctx.beginPath();
    ctx.arc(rand() * size, rand() * size, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Medium grains
  for (let i = 0; i < 180; i++) {
    ctx.fillStyle = `rgba(0,0,0,${(0.12 + rand() * 0.15).toFixed(3)})`;
    const r = 3 + rand() * 6;
    ctx.beginPath();
    ctx.ellipse(rand() * size, rand() * size, r, r * (0.5 + rand() * 0.4), rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawConcrete(ctx, size, rand) {
  fillBase(ctx, '#f4f4f4');
  // Mottled patches
  for (let i = 0; i < 90; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 8 + rand() * 34;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(0,0,0,${(0.025 + rand() * 0.05).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Pores and specks
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = `rgba(0,0,0,${(0.03 + rand() * 0.12).toFixed(3)})`;
    const r = 0.4 + rand() * 1.4;
    ctx.beginPath();
    ctx.arc(rand() * size, rand() * size, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // A couple of hairline cracks
  for (let i = 0; i < 3; i++) {
    let x = rand() * size;
    let y = rand() * size;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 8; s++) {
      x += (rand() - 0.5) * 30;
      y += 8 + rand() * 18;
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = `rgba(0,0,0,${(0.12 + rand() * 0.1).toFixed(3)})`;
    ctx.lineWidth = 0.7;
    ctx.stroke();
  }
}

const PAINTERS = {
  wood: drawWood,
  brushed: drawBrushed,
  polished: drawPolished,
  metal: drawMetal,
  fabric: drawFabric,
  leather: drawLeather,
  smooth: drawSmooth,
  glass: drawGlass,
  marble: drawMarble,
  granite: drawGranite,
  concrete: drawConcrete,
};

export function getMaterialMap(materialName) {
  if (!materialName) return null;
  if (textureCache.has(materialName)) return textureCache.get(materialName);

  const textureDef = TEXTURES.find(t => t.name === materialName);
  if (!textureDef) return null;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rand = mulberry32(hashString(textureDef.name));

  const painter = PAINTERS[textureDef.pattern] || drawSmooth;
  painter(ctx, size, rand);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;

  textureCache.set(materialName, texture);
  return texture;
}

const bumpCache = new Map();

export function getMaterialBumpMap(materialName) {
  if (!materialName) return null;
  if (bumpCache.has(materialName)) return bumpCache.get(materialName);

  const textureDef = TEXTURES.find(t => t.name === materialName);
  if (!textureDef || textureDef.pattern === 'glass') return null;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rand = mulberry32(hashString(`${textureDef.name}:bump`));

  const painter = PAINTERS[textureDef.pattern] || drawSmooth;
  painter(ctx, size, rand);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  texture.colorSpace = THREE.NoColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;

  bumpCache.set(materialName, texture);
  return texture;
}

export function getMaterialBumpScale(materialName) {
  const textureDef = TEXTURES.find(t => t.name === materialName);
  if (!textureDef) return 0;
  switch (textureDef.pattern) {
    case 'wood':
    case 'fabric':
    case 'leather':
      return 1.2;
    case 'concrete':
    case 'granite':
      return 0.75;
    case 'brushed':
    case 'metal':
      return 0.35;
    case 'marble':
    case 'polished':
      return 0.2;
    case 'glass':
      return 0;
    default:
      return 0.25;
  }
}

const floorTextureCache = new Map();

function drawHardwoodFloor(colorCtx, bumpCtx, size, rand, evening) {
  const plankRows = 8;
  const rowH = size / plankRows;

  colorCtx.fillStyle = evening ? '#a88c6d' : '#c9ae8e';
  colorCtx.fillRect(0, 0, size, size);
  bumpCtx.fillStyle = '#d8d8d8';
  bumpCtx.fillRect(0, 0, size, size);

  for (let row = 0; row < plankRows; row += 1) {
    const y = row * rowH;
    const offset = ((row % 2) * 0.5 + (rand() - 0.5) * 0.16) * size;
    const joints = [0, (size * 0.5 + offset) % size, size].sort((a, b) => a - b);

    for (let j = 0; j < joints.length - 1; j += 1) {
      const x0 = joints[j];
      const w = joints[j + 1] - x0;
      const shade = (rand() - 0.5) * 26;
      const baseR = evening ? 166 : 198;
      const baseG = evening ? 136 : 168;
      const baseB = evening ? 105 : 132;
      colorCtx.fillStyle = `rgb(${Math.round(baseR + shade)}, ${Math.round(baseG + shade * 0.85)}, ${Math.round(baseB + shade * 0.7)})`;
      colorCtx.fillRect(x0, y, w, rowH);

      const bVal = Math.round(205 + (rand() - 0.5) * 26);
      bumpCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bumpCtx.fillRect(x0, y, w, rowH);

      // Subtle wood grain streaks inside each plank
      for (let g = 0; g < 16; g += 1) {
        const gy = y + rand() * rowH;
        const alpha = (0.04 + rand() * 0.08).toFixed(3);
        colorCtx.beginPath();
        colorCtx.moveTo(x0, gy);
        colorCtx.bezierCurveTo(
          x0 + w * 0.33, gy + (rand() - 0.5) * 5,
          x0 + w * 0.66, gy + (rand() - 0.5) * 5,
          x0 + w, gy + (rand() - 0.5) * 3
        );
        colorCtx.strokeStyle = `rgba(60,38,18,${alpha})`;
        colorCtx.lineWidth = 0.6 + rand() * 1.1;
        colorCtx.stroke();

        bumpCtx.beginPath();
        bumpCtx.moveTo(x0, gy);
        bumpCtx.lineTo(x0 + w, gy);
        bumpCtx.strokeStyle = `rgba(120,120,120,${alpha})`;
        bumpCtx.lineWidth = 0.7;
        bumpCtx.stroke();
      }

      // Vertical plank joint seam
      colorCtx.fillStyle = 'rgba(55,35,20,0.28)';
      colorCtx.fillRect(x0, y, 1.5, rowH);
      bumpCtx.fillStyle = '#404040';
      bumpCtx.fillRect(x0, y, 1.5, rowH);
    }

    // Horizontal plank seam
    colorCtx.fillStyle = 'rgba(55,35,20,0.32)';
    colorCtx.fillRect(0, y, size, 1.6);
    bumpCtx.fillStyle = '#383838';
    bumpCtx.fillRect(0, y, size, 1.8);
  }
}

export function getFloorTextures(lightingMode = 'day') {
  const key = lightingMode === 'evening' ? 'evening' : 'day';
  if (floorTextureCache.has(key)) return floorTextureCache.get(key);

  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;

  const rand = mulberry32(hashString(`hardwood-floor:${key}`));
  drawHardwoodFloor(
    colorCanvas.getContext('2d'),
    bumpCanvas.getContext('2d'),
    size,
    rand,
    key === 'evening'
  );

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 3);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  map.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 3);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.anisotropy = 4;
  bumpMap.needsUpdate = true;

  const pair = { map, bumpMap };
  floorTextureCache.set(key, pair);
  return pair;
}

let wallTextureCache = null;

export function getWallTexture() {
  if (wallTextureCache) return wallTextureCache;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rand = mulberry32(hashString('plaster-wall'));

  ctx.fillStyle = '#f2efe9';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 65; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 14 + rand() * 38;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(120,112,100,${(0.018 + rand() * 0.025).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(120,112,100,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 900; i += 1) {
    ctx.fillStyle = `rgba(90,82,72,${(0.015 + rand() * 0.03).toFixed(3)})`;
    ctx.fillRect(rand() * size, rand() * size, 1.2, 1.2);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 1);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  wallTextureCache = texture;
  return texture;
}

// Resolve which procedural material should be applied to an item.
// Explicit item.material wins; otherwise fall back to a matching texture color
// (this keeps older saved projects and catalog items looking consistent).
export function getItemMaterialName(item) {
  if (item.material && TEXTURES.some(t => t.name === item.material)) {
    return item.material;
  }
  if (!item.color) return null;
  const color = item.color.toLowerCase();
  const match = TEXTURES.find(t => t.color.toLowerCase() === color);
  return match ? match.name : null;
}
