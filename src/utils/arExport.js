import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { USDZExporter } from 'three/examples/jsm/exporters/USDZExporter.js';
import { downloadFile } from './exportLayout';

const hasExcludedAncestor = (obj) => {
  let current = obj;
  while (current) {
    if (current.userData?.excludeFromExport) return true;
    current = current.parent;
  }
  return false;
};

const isExportableMesh = (obj) => {
  if (!obj.isMesh || obj.isLine || obj.isLineSegments || obj.isPoints) return false;
  if (!obj.visible) return false;
  // Skip helper wireframes, grids, collision overlays, ceilings, and selection boxes
  if (hasExcludedAncestor(obj)) return false;
  if (obj.name === 'room-grid' || obj.name === 'room-ceiling') return false;
  const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
  if (!mat || mat.wireframe || mat.isShaderMaterial) return false;
  return true;
};

/**
 * Clone the live 3D room layout into a clean, metre-scaled (1 unit = 1 m)
 * Three.js Group centered on the origin floor plane for AR/VR export.
 */
function buildExportGroup(sourceGroup, bounds) {
  const root = new THREE.Group();
  root.name = 'FurnitureDesignLayout';

  const content = new THREE.Group();
  content.name = 'LayoutContent';

  sourceGroup.updateWorldMatrix(true, true);

  sourceGroup.traverse((obj) => {
    if (!isExportableMesh(obj)) return;
    if (!obj.geometry || !obj.material) return;

    const geom = obj.geometry.clone();
    const matrix = obj.matrixWorld.clone();
    geom.applyMatrix4(matrix);

    let mat;
    const srcMat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
    if (srcMat.isMeshStandardMaterial || srcMat.isMeshPhysicalMaterial) {
      mat = new THREE.MeshStandardMaterial({
        color: srcMat.color ? srcMat.color.clone() : new THREE.Color('#cccccc'),
        roughness: srcMat.roughness ?? 0.65,
        metalness: srcMat.metalness ?? 0,
        transparent: Boolean(srcMat.transparent && srcMat.opacity < 0.99),
        opacity: srcMat.opacity ?? 1,
        emissive: srcMat.emissive ? srcMat.emissive.clone() : new THREE.Color('#000000'),
        emissiveIntensity: srcMat.emissiveIntensity ?? 0,
      });
    } else {
      mat = new THREE.MeshStandardMaterial({
        color: srcMat.color ? srcMat.color.clone() : new THREE.Color('#cccccc'),
        roughness: 0.75,
        metalness: 0,
      });
    }

    const clonedMesh = new THREE.Mesh(geom, mat);
    clonedMesh.name = obj.name || 'Part';
    content.add(clonedMesh);
  });

  // Shift layout so floor center sits at (0, 0, 0) and scale cm -> metres
  const centerX = bounds?.centerX ?? 0;
  const centerZ = bounds?.centerY ?? 0;
  content.position.set(-centerX * 0.01, 0, -centerZ * 0.01);
  content.scale.setScalar(0.01);

  root.add(content);
  root.updateMatrixWorld(true);
  return root;
}

const disposeGroup = (group) => {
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
};

export const exportSceneToGLB = async (sourceGroup, bounds, filename = 'furniture-design-ar.glb') => {
  if (!sourceGroup) throw new Error('3D scene is not ready yet. Switch to 3D View and try again.');

  const exportGroup = buildExportGroup(sourceGroup, bounds);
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
    disposeGroup(exportGroup);
  }
};

export const exportSceneToUSDZ = async (sourceGroup, bounds, filename = 'furniture-design-ar.usdz') => {
  if (!sourceGroup) throw new Error('3D scene is not ready yet. Switch to 3D View and try again.');

  const exportGroup = buildExportGroup(sourceGroup, bounds);
  const exporter = new USDZExporter();

  try {
    const arrayBuffer = await exporter.parse(exportGroup);
    const blob = new Blob([arrayBuffer], { type: 'model/vnd.usdz+zip' });
    const url = URL.createObjectURL(blob);
    downloadFile(url, filename);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return filename;
  } finally {
    disposeGroup(exportGroup);
  }
};
