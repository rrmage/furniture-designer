import * as THREE from 'three';
import type { TextureWrapMode } from '../types/domain';
import { FLOOR_TEXTURES, TEXTURES, WALL_TEXTURES } from './primitives';
import {
  PAINTERS,
  drawHardwoodFloor,
  drawNeutralHardwoodFloor,
  drawPlaster,
  drawSmooth,
  generateNormalCanvasFromSource,
  generateRoughnessCanvasFromSource,
  getFurnitureTextureDataUrl,
  getItemMaterialName,
  getMaterialBumpScale,
  getSurfaceTextureDataUrl,
  hashString,
  mulberry32,
  processUploadedTexture,
} from './texturePainters';

export {
  getFurnitureTextureDataUrl,
  getItemMaterialName,
  getMaterialBumpScale,
  getSurfaceTextureDataUrl,
  processUploadedTexture,
};

export interface FloorTexturePair {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  normalMap?: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
}

export interface SurfaceTexturePair extends FloorTexturePair {
  roughness: number;
  bumpScale: number;
  metalness: number;
  clearcoat: number;
}

export interface TextureTransformOptions {
  repeatX?: number;
  repeatY?: number;
  rotationDeg?: number;
  wrapMode?: TextureWrapMode;
}

export interface CustomTexturePBR {
  map: THREE.Texture;
  normalMap: THREE.Texture | null;
  roughnessMap: THREE.Texture | null;
}

interface CustomTextureCacheEntry {
  baseTex: THREE.Texture;
  normalTex: THREE.CanvasTexture | null;
  roughnessTex: THREE.CanvasTexture | null;
  clones: Set<THREE.Texture>;
  normalClones: Set<THREE.Texture>;
  roughnessClones: Set<THREE.Texture>;
  loaded: boolean;
  listeners: Set<() => void>;
}

const textureCache = new Map<string, THREE.CanvasTexture>();
const bumpCache = new Map<string, THREE.CanvasTexture>();
const normalCache = new Map<string, THREE.CanvasTexture>();
const roughnessCache = new Map<string, THREE.CanvasTexture>();
const floorTextureCache = new Map<string, FloorTexturePair>();
const surfaceTextureCache = new Map<string, SurfaceTexturePair>();
const customTextureCache = new Map<string, CustomTextureCacheEntry>();
const materialTransformCache = new Map<string, THREE.CanvasTexture>();
const surfaceRepeatCache = new Map<string, SurfaceTexturePair>();
const customRepeatCache = new Map<string, THREE.Texture>();
const customPbrCache = new Map<string, CustomTexturePBR>();
let wallTextureCache: THREE.CanvasTexture | null = null;

function applyWrapAndTransform<T extends THREE.Texture>(
  tex: T,
  repeatX: number,
  repeatY: number,
  rotationDeg = 0,
  wrapMode: TextureWrapMode = 'repeat'
): T {
  const wrap = wrapMode === 'mirror' ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping;
  tex.wrapS = wrap;
  tex.wrapT = wrap;
  tex.repeat.set(repeatX, repeatY);
  tex.center.set(0.5, 0.5);
  tex.rotation = THREE.MathUtils.degToRad(rotationDeg || 0);
  tex.needsUpdate = true;
  return tex;
}

function cloneWithTransform<T extends THREE.Texture>(
  baseTex: T,
  repeatX: number,
  repeatY: number,
  rotationDeg = 0,
  wrapMode: TextureWrapMode = 'repeat'
): T {
  const cloned = baseTex.clone() as T;
  cloned.colorSpace = baseTex.colorSpace;
  cloned.anisotropy = baseTex.anisotropy;
  return applyWrapAndTransform(cloned, repeatX, repeatY, rotationDeg, wrapMode);
}

const round2 = (n: number | undefined, fallback: number): number =>
  Math.round((Number.isFinite(Number(n)) ? Number(n) : fallback) * 100) / 100;

function buildMaterialCanvas(materialName: string): HTMLCanvasElement | null {
  const textureDef = TEXTURES.find((t) => t.name === materialName);
  if (!textureDef) return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const rand = mulberry32(hashString(textureDef.name));
  const painter = PAINTERS[textureDef.pattern] || drawSmooth;
  painter(ctx, size, rand);
  return canvas;
}

export function getMaterialMap(materialName: string | null | undefined): THREE.CanvasTexture | null {
  if (!materialName) return null;
  if (textureCache.has(materialName)) return textureCache.get(materialName) || null;

  const canvas = buildMaterialCanvas(materialName);
  if (!canvas) return null;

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

export function getMaterialBumpMap(materialName: string | null | undefined): THREE.CanvasTexture | null {
  if (!materialName) return null;
  if (bumpCache.has(materialName)) return bumpCache.get(materialName) || null;

  const textureDef = TEXTURES.find((t) => t.name === materialName);
  if (!textureDef || textureDef.pattern === 'glass') return null;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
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

export function getMaterialNormalMap(materialName: string | null | undefined): THREE.CanvasTexture | null {
  if (!materialName) return null;
  if (normalCache.has(materialName)) return normalCache.get(materialName) || null;

  const textureDef = TEXTURES.find((t) => t.name === materialName);
  if (!textureDef || textureDef.pattern === 'glass') return null;

  const base = getMaterialMap(materialName);
  const srcCanvas = base?.image as HTMLCanvasElement | undefined;
  if (!srcCanvas) return null;

  const bumpStrength = Math.max(0.4, getMaterialBumpScale(materialName) * 1.9);
  const normalCanvas = generateNormalCanvasFromSource(srcCanvas, bumpStrength, 256);

  const texture = new THREE.CanvasTexture(normalCanvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  texture.colorSpace = THREE.NoColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;

  normalCache.set(materialName, texture);
  return texture;
}

export function getMaterialRoughnessMap(materialName: string | null | undefined): THREE.CanvasTexture | null {
  if (!materialName) return null;
  if (roughnessCache.has(materialName)) return roughnessCache.get(materialName) || null;

  const textureDef = TEXTURES.find((t) => t.name === materialName);
  if (!textureDef || textureDef.pattern === 'glass') return null;

  const base = getMaterialMap(materialName);
  const srcCanvas = base?.image as HTMLCanvasElement | undefined;
  if (!srcCanvas) return null;

  const contrast = textureDef.advanced ? 0.52 : 0.32;
  const rCanvas = generateRoughnessCanvasFromSource(srcCanvas, contrast, 256);
  const texture = new THREE.CanvasTexture(rCanvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  texture.colorSpace = THREE.NoColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;

  roughnessCache.set(materialName, texture);
  return texture;
}

export function getMaterialTextureSet(
  materialName: string | null | undefined,
  opts: TextureTransformOptions = {}
): {
  map: THREE.CanvasTexture | null;
  bumpMap: THREE.CanvasTexture | null;
  normalMap: THREE.CanvasTexture | null;
  roughnessMap: THREE.CanvasTexture | null;
} {
  if (!materialName) return { map: null, bumpMap: null, normalMap: null, roughnessMap: null };
  const rx = round2(opts.repeatX, 2);
  const ry = round2(opts.repeatY, rx);
  const rot = Math.round(Number(opts.rotationDeg) || 0) % 360;
  const wrap: TextureWrapMode = opts.wrapMode === 'mirror' ? 'mirror' : 'repeat';

  const getCached = (kind: string, base: THREE.CanvasTexture | null): THREE.CanvasTexture | null => {
    if (!base) return null;
    if (rx === 2 && ry === 2 && rot === 0 && wrap === 'repeat') return base;
    const key = `${kind}:${materialName}:${rx}x${ry}:r${rot}:${wrap}`;
    let cached = materialTransformCache.get(key);
    if (!cached) {
      cached = cloneWithTransform(base, rx, ry, rot, wrap);
      materialTransformCache.set(key, cached);
    }
    return cached;
  };

  return {
    map: getCached('map', getMaterialMap(materialName)),
    bumpMap: getCached('bump', getMaterialBumpMap(materialName)),
    normalMap: getCached('normal', getMaterialNormalMap(materialName)),
    roughnessMap: getCached('rough', getMaterialRoughnessMap(materialName)),
  };
}

export function getFloorTextures(lightingMode = 'day'): FloorTexturePair {
  const key = lightingMode === 'evening' ? 'evening' : 'day';
  const cached = floorTextureCache.get(key);
  if (cached) return cached;

  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;

  const colorCtx = colorCanvas.getContext('2d');
  const bumpCtx = bumpCanvas.getContext('2d');
  const rand = mulberry32(hashString(`hardwood-floor:${key}`));
  if (colorCtx && bumpCtx) {
    drawHardwoodFloor(colorCtx, bumpCtx, size, rand, key === 'evening');
  }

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

  const normalMap = new THREE.CanvasTexture(generateNormalCanvasFromSource(bumpCanvas, 1.9, 256));
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(3, 3);
  normalMap.colorSpace = THREE.NoColorSpace;
  normalMap.anisotropy = 4;
  normalMap.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(generateRoughnessCanvasFromSource(colorCanvas, 0.34, 256));
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(3, 3);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.anisotropy = 4;
  roughnessMap.needsUpdate = true;

  const pair: FloorTexturePair = { map, bumpMap, normalMap, roughnessMap };
  floorTextureCache.set(key, pair);
  return pair;
}

export function getNeutralFloorTextures(): FloorTexturePair {
  const key = 'neutral-tint';
  const cached = floorTextureCache.get(key);
  if (cached) return cached;

  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;

  const colorCtx = colorCanvas.getContext('2d');
  const bumpCtx = bumpCanvas.getContext('2d');
  const rand = mulberry32(hashString('hardwood-floor:neutral'));
  if (colorCtx && bumpCtx) {
    drawNeutralHardwoodFloor(colorCtx, bumpCtx, size, rand);
  }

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

  const normalMap = new THREE.CanvasTexture(generateNormalCanvasFromSource(bumpCanvas, 1.9, 256));
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(3, 3);
  normalMap.colorSpace = THREE.NoColorSpace;
  normalMap.anisotropy = 4;
  normalMap.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(generateRoughnessCanvasFromSource(colorCanvas, 0.34, 256));
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(3, 3);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.anisotropy = 4;
  roughnessMap.needsUpdate = true;

  const pair: FloorTexturePair = { map, bumpMap, normalMap, roughnessMap };
  floorTextureCache.set(key, pair);
  return pair;
}

export function getWallTexture(): THREE.CanvasTexture {
  if (wallTextureCache) return wallTextureCache;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rand = mulberry32(hashString('plaster-wall'));

  if (ctx) {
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

export function getSurfaceTexturePair(
  surfaceId: string | undefined,
  kind: 'floor' | 'wall' = 'floor',
  repeatX = 3,
  repeatY = 3,
  rotationDeg = 0,
  wrapMode: TextureWrapMode = 'repeat'
): SurfaceTexturePair {
  const list = kind === 'wall' ? WALL_TEXTURES : FLOOR_TEXTURES;
  const def = list.find((item) => item.id === surfaceId) || list[0];
  const rx = round2(repeatX, 1);
  const ry = round2(repeatY, 1);
  const rot = Math.round(Number(rotationDeg) || 0) % 360;
  const wrap: TextureWrapMode = wrapMode === 'mirror' ? 'mirror' : 'repeat';
  const scaleKey = `${kind}:${def.id}:${rx}x${ry}:r${rot}:${wrap}`;
  const cachedScale = surfaceRepeatCache.get(scaleKey);
  if (cachedScale) {
    return cachedScale;
  }

  let basePair: SurfaceTexturePair;
  if (def.pattern === 'hardwood') {
    const pair = getNeutralFloorTextures();
    basePair = {
      ...pair,
      roughness: def.roughness,
      bumpScale: def.bumpScale,
      metalness: def.metalness ?? 0.04,
      clearcoat: def.clearcoat ?? 0,
    };
  } else {
    const key = `${kind}:${def.id}`;
    const cachedBase = surfaceTextureCache.get(key);
    if (cachedBase) {
      basePair = cachedBase;
    } else {
      const size = 256;
      const colorCanvas = document.createElement('canvas');
      colorCanvas.width = size;
      colorCanvas.height = size;
      const ctx = colorCanvas.getContext('2d');
      const painter = PAINTERS[def.pattern] || drawPlaster;
      if (ctx) {
        painter(ctx, size, mulberry32(hashString(`surface:${key}`)));
      }

      const map = new THREE.CanvasTexture(colorCanvas);
      map.wrapS = THREE.RepeatWrapping;
      map.wrapT = THREE.RepeatWrapping;
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 4;
      map.needsUpdate = true;

      const bumpMap = new THREE.CanvasTexture(colorCanvas);
      bumpMap.wrapS = THREE.RepeatWrapping;
      bumpMap.wrapT = THREE.RepeatWrapping;
      bumpMap.colorSpace = THREE.NoColorSpace;
      bumpMap.anisotropy = 4;
      bumpMap.needsUpdate = true;

      const normalStrength = Math.max(0.55, def.bumpScale * 2.0);
      const normalMap = new THREE.CanvasTexture(
        generateNormalCanvasFromSource(colorCanvas, normalStrength, 256)
      );
      normalMap.wrapS = THREE.RepeatWrapping;
      normalMap.wrapT = THREE.RepeatWrapping;
      normalMap.colorSpace = THREE.NoColorSpace;
      normalMap.anisotropy = 4;
      normalMap.needsUpdate = true;

      const roughnessMap = new THREE.CanvasTexture(
        generateRoughnessCanvasFromSource(colorCanvas, def.advanced ? 0.5 : 0.3, 256)
      );
      roughnessMap.wrapS = THREE.RepeatWrapping;
      roughnessMap.wrapT = THREE.RepeatWrapping;
      roughnessMap.colorSpace = THREE.NoColorSpace;
      roughnessMap.anisotropy = 4;
      roughnessMap.needsUpdate = true;

      basePair = {
        map,
        bumpMap,
        normalMap,
        roughnessMap,
        roughness: def.roughness,
        bumpScale: def.bumpScale,
        metalness: def.metalness ?? 0,
        clearcoat: def.clearcoat ?? 0,
      };
      surfaceTextureCache.set(key, basePair);
    }
  }

  const scaledPair: SurfaceTexturePair = {
    map: cloneWithTransform(basePair.map, rx, ry, rot, wrap),
    bumpMap: cloneWithTransform(basePair.bumpMap, rx, ry, rot, wrap),
    normalMap: basePair.normalMap ? cloneWithTransform(basePair.normalMap, rx, ry, rot, wrap) : undefined,
    roughnessMap: basePair.roughnessMap ? cloneWithTransform(basePair.roughnessMap, rx, ry, rot, wrap) : undefined,
    roughness: basePair.roughness,
    bumpScale: basePair.bumpScale,
    metalness: basePair.metalness,
    clearcoat: basePair.clearcoat,
  };
  surfaceRepeatCache.set(scaleKey, scaledPair);
  return scaledPair;
}

function ensureCustomTextureEntry(dataUrl: string): CustomTextureCacheEntry {
  const entry = customTextureCache.get(dataUrl);
  if (entry) return entry;

  const img = new Image();
  const baseTex = new THREE.Texture(img);
  baseTex.wrapS = THREE.RepeatWrapping;
  baseTex.wrapT = THREE.RepeatWrapping;
  baseTex.colorSpace = THREE.SRGBColorSpace;
  baseTex.anisotropy = 4;

  const created: CustomTextureCacheEntry = {
    baseTex,
    normalTex: null,
    roughnessTex: null,
    clones: new Set(),
    normalClones: new Set(),
    roughnessClones: new Set(),
    loaded: false,
    listeners: new Set(),
  };

  img.onload = () => {
    created.loaded = true;
    baseTex.needsUpdate = true;

    try {
      const normalCanvas = generateNormalCanvasFromSource(img, 1.8, 256);
      const normalTex = new THREE.CanvasTexture(normalCanvas);
      normalTex.wrapS = THREE.RepeatWrapping;
      normalTex.wrapT = THREE.RepeatWrapping;
      normalTex.colorSpace = THREE.NoColorSpace;
      normalTex.anisotropy = 4;
      normalTex.needsUpdate = true;
      created.normalTex = normalTex;

      const roughCanvas = generateRoughnessCanvasFromSource(img, 0.36, 256);
      const roughTex = new THREE.CanvasTexture(roughCanvas);
      roughTex.wrapS = THREE.RepeatWrapping;
      roughTex.wrapT = THREE.RepeatWrapping;
      roughTex.colorSpace = THREE.NoColorSpace;
      roughTex.anisotropy = 4;
      roughTex.needsUpdate = true;
      created.roughnessTex = roughTex;
    } catch {
      // Cross-origin or tainted SVG fallback: keep albedo only
    }

    created.clones.forEach((c) => {
      c.needsUpdate = true;
    });
    created.normalClones.forEach((c) => {
      if (created.normalTex) {
        c.image = created.normalTex.image;
        c.needsUpdate = true;
      }
    });
    created.roughnessClones.forEach((c) => {
      if (created.roughnessTex) {
        c.image = created.roughnessTex.image;
        c.needsUpdate = true;
      }
    });
    created.listeners.forEach((cb) => cb());
  };

  img.src = dataUrl;
  customTextureCache.set(dataUrl, created);
  return created;
}

export function subscribeCustomTextureLoad(
  dataUrl: string | null | undefined,
  callback: () => void
): () => void {
  if (!dataUrl || typeof dataUrl !== 'string') return () => {};
  const entry = ensureCustomTextureEntry(dataUrl);
  if (entry.loaded) return () => {};
  entry.listeners.add(callback);
  return () => {
    entry.listeners.delete(callback);
  };
}

export function getCustomTexture(
  dataUrl: string | null | undefined,
  repeatX = 2,
  repeatY = 2,
  rotationDeg = 0,
  wrapMode: TextureWrapMode = 'repeat'
): THREE.Texture | null {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  const entry = ensureCustomTextureEntry(dataUrl);
  const rx = round2(repeatX, 1);
  const ry = round2(repeatY, 1);
  const rot = Math.round(Number(rotationDeg) || 0) % 360;
  const wrap: TextureWrapMode = wrapMode === 'mirror' ? 'mirror' : 'repeat';
  const repeatKey = `${dataUrl}::${rx}x${ry}:r${rot}:${wrap}`;
  let cachedClone = customRepeatCache.get(repeatKey);
  if (!cachedClone) {
    cachedClone = cloneWithTransform(entry.baseTex, rx, ry, rot, wrap);
    entry.clones.add(cachedClone);
    customRepeatCache.set(repeatKey, cachedClone);
  }
  return cachedClone;
}

export function getCustomTexturePBR(
  dataUrl: string | null | undefined,
  repeatX = 2,
  repeatY = 2,
  rotationDeg = 0,
  wrapMode: TextureWrapMode = 'repeat'
): CustomTexturePBR | null {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  const entry = ensureCustomTextureEntry(dataUrl);
  const rx = round2(repeatX, 1);
  const ry = round2(repeatY, 1);
  const rot = Math.round(Number(rotationDeg) || 0) % 360;
  const wrap: TextureWrapMode = wrapMode === 'mirror' ? 'mirror' : 'repeat';
  const key = `${dataUrl}::${rx}x${ry}:r${rot}:${wrap}`;
  const existing = customPbrCache.get(key);
  if (existing && (existing.normalMap || !entry.normalTex)) {
    return existing;
  }

  const map = getCustomTexture(dataUrl, rx, ry, rot, wrap)!;
  const normalMap = entry.normalTex
    ? cloneWithTransform(entry.normalTex, rx, ry, rot, wrap)
    : null;
  const roughnessMap = entry.roughnessTex
    ? cloneWithTransform(entry.roughnessTex, rx, ry, rot, wrap)
    : null;

  if (normalMap) entry.normalClones.add(normalMap);
  if (roughnessMap) entry.roughnessClones.add(roughnessMap);

  const result: CustomTexturePBR = { map, normalMap, roughnessMap };
  customPbrCache.set(key, result);
  return result;
}
