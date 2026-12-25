import * as THREE from 'three';
import { downloadFile } from './exportLayout';

const MAX_BAKED_TEX_SIZE = 1024;

const hasExcludedAncestor = (obj) => {
  let current = obj;
  while (current) {
    if (current.userData?.excludeFromExport) return true;
    current = current.parent;
  }
  return false;
};

const isExportableObject = (obj) => {
  if ((!obj.isMesh && !obj.isInstancedMesh) || obj.isLine || obj.isLineSegments || obj.isPoints) return false;
  if (!obj.visible) return false;
  if (hasExcludedAncestor(obj)) return false;
  if (obj.name === 'room-grid' || obj.name === 'room-ceiling') return false;
  const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
  if (!mat || mat.wireframe || mat.isShaderMaterial) return false;
  return true;
};

const waitForImage = (img) =>
  new Promise((resolve) => {
    if (!img) {
      resolve(null);
      return;
    }
    if (typeof HTMLCanvasElement !== 'undefined' && img instanceof HTMLCanvasElement) {
      resolve(img);
      return;
    }
    if (typeof ImageBitmap !== 'undefined' && img instanceof ImageBitmap) {
      resolve(img);
      return;
    }
    if (img.complete && (img.naturalWidth > 0 || img.width > 0)) {
      resolve(img);
      return;
    }
    const onDone = () => {
      cleanup();
      resolve((img.naturalWidth > 0 || img.width > 0) ? img : null);
    };
    const cleanup = () => {
      img.removeEventListener?.('load', onDone);
      img.removeEventListener?.('error', onDone);
    };
    img.addEventListener?.('load', onDone, { once: true });
    img.addEventListener?.('error', onDone, { once: true });
    setTimeout(onDone, 1500);
  });

/**
 * Bake a Three.js Texture (custom uploaded image or procedural CanvasTexture)
 * multiplied by `tintColor` and tiled to `repeatX x repeatY` into a standalone
 * PNG-backed CanvasTexture so GLB and USDZ viewers show accurate patterns even
 * without KHR_texture_transform support.
 */
async function bakeColorTexture(srcTex, tintColor) {
  if (!srcTex || !srcTex.image) return null;
  const source = await waitForImage(srcTex.image);
  if (!source) return null;

  const srcW = source.naturalWidth || source.videoWidth || source.width || 256;
  const srcH = source.naturalHeight || source.videoHeight || source.height || 256;
  if (srcW <= 0 || srcH <= 0) return null;

  const repX = Math.max(1, Math.min(8, Math.round(srcTex.repeat?.x || 1)));
  const repY = Math.max(1, Math.min(8, Math.round(srcTex.repeat?.y || 1)));

  // Keep final baked canvas crisp yet bounded for fast mobile AR loading
  const tileW = Math.min(512, srcW);
  const tileH = Math.min(512, srcH);
  const rawW = tileW * repX;
  const rawH = tileH * repY;
  const clampScale = Math.min(1, MAX_BAKED_TEX_SIZE / Math.max(rawW, rawH));

  const outW = Math.max(1, Math.round(rawW * clampScale));
  const outH = Math.max(1, Math.round(rawH * clampScale));

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const drawW = outW / repX;
  const drawH = outH / repY;
  for (let y = 0; y < repY; y += 1) {
    for (let x = 0; x < repX; x += 1) {
      ctx.drawImage(source, x * drawW, y * drawH, drawW + 0.5, drawH + 0.5);
    }
  }

  // Multiply tint color directly into pixels when material color is not pure white
  if (tintColor && (tintColor.r < 0.995 || tintColor.g < 0.995 || tintColor.b < 0.995)) {
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = `#${tintColor.getHexString()}`;
    ctx.fillRect(0, 0, outW, outH);
    ctx.globalCompositeOperation = 'source-over';
  }

  const baked = new THREE.CanvasTexture(canvas);
  baked.colorSpace = THREE.SRGBColorSpace;
  baked.wrapS = THREE.RepeatWrapping;
  baked.wrapT = THREE.RepeatWrapping;
  baked.flipY = false; // glTF convention when drawing straight from canvas
  baked.needsUpdate = true;
  return baked;
}

/**
 * Convert a grayscale bump canvas/image into a glTF-compatible tangent-space normal map.
 */
async function bakeNormalMapFromBump(bumpTex, strength = 1.6) {
  if (!bumpTex || !bumpTex.image) return null;
  const source = await waitForImage(bumpTex.image);
  if (!source) return null;

  const srcW = source.naturalWidth || source.width || 256;
  const srcH = source.naturalHeight || source.height || 256;
  const size = Math.min(256, Math.max(64, Math.min(srcW, srcH)));

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(source, 0, 0, size, size);

  let srcData;
  try {
    srcData = ctx.getImageData(0, 0, size, size).data;
  } catch {
    return null;
  }

  const out = ctx.createImageData(size, size);
  const dst = out.data;
  const lum = (x, y) => {
    const cx = ((x % size) + size) % size;
    const cy = ((y % size) + size) % size;
    const idx = (cy * size + cx) * 4;
    return srcData[idx] / 255;
  };

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = (lum(x + 1, y) - lum(x - 1, y)) * strength;
      const dy = (lum(x, y + 1) - lum(x, y - 1)) * strength;
      const dz = 1;
      const len = Math.hypot(dx, dy, dz) || 1;
      const idx = (y * size + x) * 4;
      dst[idx] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round(((dz / len) * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  ctx.putImageData(out, 0, 0);

  const normalTex = new THREE.CanvasTexture(canvas);
  normalTex.colorSpace = THREE.NoColorSpace;
  normalTex.wrapS = THREE.RepeatWrapping;
  normalTex.wrapT = THREE.RepeatWrapping;
  normalTex.repeat.copy(bumpTex.repeat || new THREE.Vector2(1, 1));
  normalTex.flipY = false;
  normalTex.needsUpdate = true;
  return normalTex;
}

async function createExportMaterial(srcMat, instanceColor, bakedCache) {
  const baseColor = instanceColor
    ? instanceColor.clone()
    : (srcMat.color ? srcMat.color.clone() : new THREE.Color('#cccccc'));

  const hasMap = Boolean(srcMat.map);
  const mapKey = hasMap
    ? `${srcMat.map.uuid}:${baseColor.getHexString()}:${Math.round(srcMat.map.repeat?.x || 1)}x${Math.round(srcMat.map.repeat?.y || 1)}`
    : null;

  let bakedMap = null;
  if (hasMap) {
    if (!bakedCache.has(mapKey)) {
      bakedCache.set(mapKey, await bakeColorTexture(srcMat.map, baseColor));
    }
    bakedMap = bakedCache.get(mapKey);
  }

  let bakedNormal = null;
  if (srcMat.bumpMap && (srcMat.bumpScale ?? 0) > 0.05) {
    const bumpKey = `bump:${srcMat.bumpMap.uuid}:${Math.round(srcMat.bumpMap.repeat?.x || 1)}x${Math.round(srcMat.bumpMap.repeat?.y || 1)}`;
    if (!bakedCache.has(bumpKey)) {
      const strength = Math.min(2.6, Math.max(0.6, (srcMat.bumpScale || 0.8) * 1.4));
      bakedCache.set(bumpKey, await bakeNormalMapFromBump(srcMat.bumpMap, strength));
    }
    bakedNormal = bakedCache.get(bumpKey);
  }

  return new THREE.MeshStandardMaterial({
    // When color is already baked into the map pixels, keep material color pure white
    color: bakedMap ? new THREE.Color('#ffffff') : baseColor,
    map: bakedMap || null,
    normalMap: bakedNormal || null,
    normalScale: bakedNormal ? new THREE.Vector2(0.75, 0.75) : new THREE.Vector2(1, 1),
    roughness: srcMat.roughness ?? 0.65,
    metalness: srcMat.metalness ?? 0,
    transparent: Boolean(srcMat.transparent && (srcMat.opacity ?? 1) < 0.99),
    opacity: srcMat.opacity ?? 1,
    emissive: srcMat.emissive ? srcMat.emissive.clone() : new THREE.Color('#000000'),
    emissiveIntensity: srcMat.emissiveIntensity ?? 0,
  });
}

/**
 * Clone the live 3D room layout into a clean, metre-scaled (1 unit = 1 m)
 * Three.js Group centered on the origin floor plane for AR/VR export, baking
 * all custom/procedural textures and expanding InstancedMesh entries.
 */
async function buildExportGroup(sourceGroup, bounds) {
  const root = new THREE.Group();
  root.name = 'FurnitureDesignLayout';

  const content = new THREE.Group();
  content.name = 'LayoutContent';

  sourceGroup.updateWorldMatrix(true, true);

  const exportables = [];
  sourceGroup.traverse((obj) => {
    if (!isExportableObject(obj)) return;
    if (!obj.geometry || !obj.material) return;
    exportables.push(obj);
  });

  const bakedCache = new Map();
  const instanceMat = new THREE.Matrix4();
  const worldMat = new THREE.Matrix4();
  const instanceColor = new THREE.Color();

  for (const obj of exportables) {
    const srcMat = Array.isArray(obj.material) ? obj.material[0] : obj.material;

    if (obj.isInstancedMesh) {
      for (let i = 0; i < obj.count; i += 1) {
        obj.getMatrixAt(i, instanceMat);
        worldMat.multiplyMatrices(obj.matrixWorld, instanceMat);
        const geom = obj.geometry.clone();
        geom.applyMatrix4(worldMat);

        let perInstanceColor = null;
        if (obj.instanceColor) {
          obj.getColorAt(i, instanceColor);
          perInstanceColor = instanceColor;
        }
        const mat = await createExportMaterial(srcMat, perInstanceColor, bakedCache);
        const clonedMesh = new THREE.Mesh(geom, mat);
        clonedMesh.name = `${obj.name || 'Instance'}-${i}`;
        content.add(clonedMesh);
      }
    } else {
      const geom = obj.geometry.clone();
      geom.applyMatrix4(obj.matrixWorld);
      const mat = await createExportMaterial(srcMat, null, bakedCache);
      const clonedMesh = new THREE.Mesh(geom, mat);
      clonedMesh.name = obj.name || 'Part';
      content.add(clonedMesh);
    }
  }

  // Shift layout so floor center sits at (0, 0, 0) and scale cm -> metres
  const centerX = bounds?.centerX ?? 0;
  const centerZ = bounds?.centerY ?? 0;
  content.position.set(-centerX * 0.01, 0, -centerZ * 0.01);
  content.scale.setScalar(0.01);

  root.add(content);
  root.updateMatrixWorld(true);
  return { root, bakedCache };
}

const disposeExportResources = (group, bakedCache) => {
  group.traverse((obj) => {
    if (obj.isMesh) {
      obj.geometry?.dispose?.();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose?.());
      } else {
        obj.material?.dispose?.();
      }
    }
  });
  bakedCache?.forEach((tex) => tex?.dispose?.());
  bakedCache?.clear?.();
};

export const exportSceneToGLB = async (sourceGroup, bounds, filename = 'furniture-design-ar.glb') => {
  if (!sourceGroup) throw new Error('3D scene is not ready yet. Switch to 3D View and try again.');

  const [{ GLTFExporter }, { root: exportGroup, bakedCache }] = await Promise.all([
    import('three/examples/jsm/exporters/GLTFExporter.js'),
    buildExportGroup(sourceGroup, bounds),
  ]);
  const exporter = new GLTFExporter();

  try {
    const buffer = await new Promise((resolve, reject) => {
      exporter.parse(
        exportGroup,
        (result) => resolve(result),
        (err) => reject(err || new Error('GLB export failed')),
        { binary: true }
      );
    });

    const blob = new Blob([buffer], { type: 'model/gltf-binary' });
    const url = URL.createObjectURL(blob);
    downloadFile(url, filename);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return filename;
  } finally {
    disposeExportResources(exportGroup, bakedCache);
  }
};

export const exportSceneToUSDZ = async (sourceGroup, bounds, filename = 'furniture-design-ar.usdz') => {
  if (!sourceGroup) throw new Error('3D scene is not ready yet. Switch to 3D View and try again.');

  const [{ USDZExporter }, { root: exportGroup, bakedCache }] = await Promise.all([
    import('three/examples/jsm/exporters/USDZExporter.js'),
    buildExportGroup(sourceGroup, bounds),
  ]);
  const exporter = new USDZExporter();

  try {
    const arrayBuffer = await exporter.parse(exportGroup);
    const blob = new Blob([arrayBuffer], { type: 'model/vnd.usdz+zip' });
    const url = URL.createObjectURL(blob);
    downloadFile(url, filename);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return filename;
  } finally {
    disposeExportResources(exportGroup, bakedCache);
  }
};
