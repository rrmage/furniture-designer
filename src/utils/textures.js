import * as THREE from 'three';
import { FLOOR_TEXTURES, TEXTURES, WALL_TEXTURES } from './primitives';
import {
  PAINTERS,
  drawHardwoodFloor,
  drawNeutralHardwoodFloor,
  drawPlaster,
  drawSmooth,
  getItemMaterialName,
  getMaterialBumpScale,
  getSurfaceTextureDataUrl,
  hashString,
  mulberry32,
  processUploadedTexture,
} from './texturePainters';

export {
  getItemMaterialName,
  getMaterialBumpScale,
  getSurfaceTextureDataUrl,
  processUploadedTexture,
};

const textureCache = new Map();
const bumpCache = new Map();
const floorTextureCache = new Map();
const surfaceTextureCache = new Map();
const customTextureCache = new Map();
let wallTextureCache = null;

export function getMaterialMap(materialName) {
  if (!materialName) return null;
  if (textureCache.has(materialName)) return textureCache.get(materialName);

  const textureDef = TEXTURES.find((t) => t.name === materialName);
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

export function getMaterialBumpMap(materialName) {
  if (!materialName) return null;
  if (bumpCache.has(materialName)) return bumpCache.get(materialName);

  const textureDef = TEXTURES.find((t) => t.name === materialName);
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

export function getNeutralFloorTextures() {
  const key = 'neutral-tint';
  if (floorTextureCache.has(key)) return floorTextureCache.get(key);

  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;

  const rand = mulberry32(hashString('hardwood-floor:neutral'));
  drawNeutralHardwoodFloor(
    colorCanvas.getContext('2d'),
    bumpCanvas.getContext('2d'),
    size,
    rand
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

const surfaceRepeatCache = new Map();
const customRepeatCache = new Map();

function cloneWithRepeat(baseTex, repeatX, repeatY) {
  const cloned = baseTex.clone();
  cloned.wrapS = THREE.RepeatWrapping;
  cloned.wrapT = THREE.RepeatWrapping;
  cloned.colorSpace = baseTex.colorSpace;
  cloned.anisotropy = baseTex.anisotropy;
  cloned.repeat.set(repeatX, repeatY);
  cloned.needsUpdate = true;
  return cloned;
}

/**
 * Generate a cached neutral grayscale color + bump map pair for a room floor or wall texture,
 * isolated per repeatX × repeatY so different rooms can have independent scales.
 */
export function getSurfaceTexturePair(surfaceId, kind = 'floor', repeatX = 3, repeatY = 3) {
  const list = kind === 'wall' ? WALL_TEXTURES : FLOOR_TEXTURES;
  const def = list.find((item) => item.id === surfaceId) || list[0];
  const rx = Math.round((Number(repeatX) || 1) * 100) / 100;
  const ry = Math.round((Number(repeatY) || 1) * 100) / 100;
  const scaleKey = `${kind}:${def.id}:${rx}x${ry}`;
  if (surfaceRepeatCache.has(scaleKey)) {
    return surfaceRepeatCache.get(scaleKey);
  }

  let basePair;
  if (def.pattern === 'hardwood') {
    const pair = getNeutralFloorTextures();
    basePair = { ...pair, roughness: def.roughness, bumpScale: def.bumpScale };
  } else {
    const key = `${kind}:${def.id}`;
    if (!surfaceTextureCache.has(key)) {
      const size = 256;
      const colorCanvas = document.createElement('canvas');
      colorCanvas.width = size;
      colorCanvas.height = size;
      const painter = PAINTERS[def.pattern] || drawPlaster;
      painter(colorCanvas.getContext('2d'), size, mulberry32(hashString(`surface:${key}`)));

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

      surfaceTextureCache.set(key, { map, bumpMap, roughness: def.roughness, bumpScale: def.bumpScale });
    }
    basePair = surfaceTextureCache.get(key);
  }

  const scaledPair = {
    map: cloneWithRepeat(basePair.map, rx, ry),
    bumpMap: cloneWithRepeat(basePair.bumpMap, rx, ry),
    roughness: basePair.roughness,
    bumpScale: basePair.bumpScale,
  };
  surfaceRepeatCache.set(scaleKey, scaledPair);
  return scaledPair;
}

/**
 * Load & cache a repeating THREE.Texture from a user-uploaded data URL,
 * returning a lightweight repeat-isolated clone sharing the decoded Image source.
 */
export function getCustomTexture(dataUrl, repeatX = 2, repeatY = 2) {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  let entry = customTextureCache.get(dataUrl);
  if (!entry) {
    const img = new Image();
    const baseTex = new THREE.Texture(img);
    baseTex.wrapS = THREE.RepeatWrapping;
    baseTex.wrapT = THREE.RepeatWrapping;
    baseTex.colorSpace = THREE.SRGBColorSpace;
    baseTex.anisotropy = 4;
    entry = { baseTex, clones: new Set(), loaded: false };
    img.onload = () => {
      entry.loaded = true;
      baseTex.needsUpdate = true;
      entry.clones.forEach((c) => {
        c.needsUpdate = true;
      });
    };
    img.src = dataUrl;
    customTextureCache.set(dataUrl, entry);
  }

  const rx = Math.round((Number(repeatX) || 1) * 100) / 100;
  const ry = Math.round((Number(repeatY) || 1) * 100) / 100;
  const repeatKey = `${dataUrl}::${rx}x${ry}`;
  let cachedClone = customRepeatCache.get(repeatKey);
  if (!cachedClone) {
    cachedClone = cloneWithRepeat(entry.baseTex, rx, ry);
    entry.clones.add(cachedClone);
    customRepeatCache.set(repeatKey, cachedClone);
  }
  return cachedClone;
}

