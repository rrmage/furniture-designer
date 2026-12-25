// Helpers to keep rotation consistent across the app.
// Older projects stored rotation as a single number (yaw in degrees),
// newer ones use { x, y, z } in degrees.

export function normalizeRotation(rotation) {
  if (typeof rotation === 'number' && Number.isFinite(rotation)) {
    return { x: 0, y: rotation, z: 0 };
  }
  if (rotation && typeof rotation === 'object') {
    return {
      x: Number(rotation.x) || 0,
      y: Number(rotation.y) || 0,
      z: Number(rotation.z) || 0,
    };
  }
  return { x: 0, y: 0, z: 0 };
}

export function rotationToRadians(rotation) {
  const r = normalizeRotation(rotation);
  return {
    x: (r.x * Math.PI) / 180,
    y: (r.y * Math.PI) / 180,
    z: (r.z * Math.PI) / 180,
  };
}

// Axis-aligned bounding box of an item on the floor plan.
// Items rotate around their center (x + width/2, y + depth/2) with yaw = rotation.y.
export function getFootprint(item) {
  const yaw = (normalizeRotation(item.rotation).y * Math.PI) / 180;
  const cos = Math.abs(Math.cos(yaw));
  const sin = Math.abs(Math.sin(yaw));
  const width = item.width * cos + item.depth * sin;
  const depth = item.width * sin + item.depth * cos;
  const centerX = item.x + item.width / 2;
  const centerY = item.y + item.depth / 2;
  return {
    minX: centerX - width / 2,
    maxX: centerX + width / 2,
    minY: centerY - depth / 2,
    maxY: centerY + depth / 2,
    width,
    depth,
  };
}
