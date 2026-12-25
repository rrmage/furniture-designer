import * as THREE from 'three';

/**
 * Create a BoxGeometry for a cut wall segment with front/back UVs
 * mapped to `[x0/totalLen .. x1/totalLen] x [y0/totalHeight .. y1/totalHeight]`
 * so wall patterns (brick, subway tile, slats, custom uploads) stay seamless
 * across door headers, window sills, and pillars.
 */
export function createCutBoxGeometry(piece, totalLen, totalHeight, thickness) {
  const w = Math.max(0.4, piece.w);
  const h = Math.max(0.4, piece.h);
  const d = Math.max(1, thickness);
  const geom = new THREE.BoxGeometry(w, h, d);

  const pos = geom.attributes.position;
  const norm = geom.attributes.normal;
  const uv = geom.attributes.uv;
  if (!pos || !norm || !uv) return geom;

  const safeLen = Math.max(1, totalLen);
  const safeH = Math.max(1, totalHeight);
  const u0 = piece.x0 / safeLen;
  const u1 = piece.x1 / safeLen;
  const v0 = piece.y0 / safeH;
  const v1 = piece.y1 / safeH;

  for (let i = 0; i < pos.count; i += 1) {
    const nz = norm.getZ(i);
    if (Math.abs(nz) > 0.5) {
      const fx = (pos.getX(i) + w / 2) / w;
      const fy = (pos.getY(i) + h / 2) / h;
      const u = nz > 0 ? (u0 + fx * (u1 - u0)) : (1 - (u0 + fx * (u1 - u0)));
      const v = v0 + fy * (v1 - v0);
      uv.setXY(i, u, v);
    }
  }
  uv.needsUpdate = true;
  return geom;
}

/**
 * Create a pair of extruded corner spandrels filling the top corners of an
 * arched opening void so rectangular wall cuts get smooth curved arch tops.
 */
export function createArchSpandrelsGeometry(archWidth, archR, thickness, totalLen, totalHeight, opStart, archBaseY) {
  const hw = archWidth / 2;
  const r = Math.min(archR, hw);
  const d = Math.max(1, thickness);

  const leftShape = new THREE.Shape();
  leftShape.moveTo(-hw, 0);
  leftShape.lineTo(-hw, r);
  leftShape.lineTo(0, r);
  leftShape.absarc(0, 0, r, Math.PI / 2, Math.PI, false);
  leftShape.closePath();

  const rightShape = new THREE.Shape();
  rightShape.moveTo(0, r);
  rightShape.lineTo(hw, r);
  rightShape.lineTo(hw, 0);
  rightShape.absarc(0, 0, r, 0, Math.PI / 2, false);
  rightShape.closePath();

  const geom = new THREE.ExtrudeGeometry([leftShape, rightShape], {
    depth: d,
    bevelEnabled: false,
    curveSegments: 20,
  });
  geom.translate(0, 0, -d / 2);

  const pos = geom.attributes.position;
  const uv = geom.attributes.uv;
  if (pos && uv) {
    const safeLen = Math.max(1, totalLen);
    const safeH = Math.max(1, totalHeight);
    for (let i = 0; i < pos.count; i += 1) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      uv.setXY(i, (opStart + hw + px) / safeLen, (archBaseY + py) / safeH);
    }
    uv.needsUpdate = true;
  }

  return geom;
}
