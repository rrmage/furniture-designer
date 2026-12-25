import { normalizeRotation } from './rotation';

// Geometry and formatting helpers for the measurement tools.
// All coordinates/distances are in centimetres, matching the 2D SVG user units.

export const clampValue = (value, min, max) => Math.max(min, Math.min(value, max));

const round1 = (value) => Math.round(value * 10) / 10;
const round2 = (value) => Math.round(value * 100) / 100;

export function distanceBetween(a, b) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

// Format a number without trailing ".0".
export function formatNumber(value) {
  const rounded = round1(Number(value) || 0);
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function formatDistance(value) {
  return `${formatNumber(value)} cm`;
}

// Corners of an item's actual (rotated) footprint, in floor-plan coordinates.
// Matches the SVG rotation: around the item's center, positive yaw clockwise.
export function getItemPolygon(item) {
  const { x, y, width, depth } = item;
  const yaw = (normalizeRotation(item.rotation).y * Math.PI) / 180;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const cx = x + width / 2;
  const cy = y + depth / 2;
  const hw = width / 2;
  const hd = depth / 2;
  const local = [
    [-hw, -hd],
    [hw, -hd],
    [hw, hd],
    [-hw, hd],
  ];
  return local.map(([lx, ly]) => ({
    x: cx + lx * cos - ly * sin,
    y: cy + lx * sin + ly * cos,
  }));
}

export function getItemCenter(item) {
  return { x: item.x + item.width / 2, y: item.y + item.depth / 2 };
}

// Useful points on an item for the ruler to snap to: corners, edge midpoints, center.
export function getItemAnchors(item) {
  const corners = getItemPolygon(item);
  const center = getItemCenter(item);
  const anchors = corners.map(p => ({ x: p.x, y: p.y }));
  for (let i = 0; i < 4; i++) {
    const a = corners[i];
    const b = corners[(i + 1) % 4];
    anchors.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  }
  anchors.push(center);
  return anchors;
}

// Clamp a point to the floor plan: points inside any room stay as they are,
// points in the empty space around rooms snap to the nearest room edge.
export function clampPointToRooms(x, y, rooms) {
  const list = Array.isArray(rooms)
    ? rooms.filter(room => room && room.width > 0 && room.depth > 0)
    : [];
  if (list.length === 0) return { x, y };

  for (const room of list) {
    if (x >= room.x && x <= room.x + room.width && y >= room.y && y <= room.y + room.depth) {
      return { x, y };
    }
  }

  let best = null;
  let bestDist = Infinity;
  for (const room of list) {
    const px = clampValue(x, room.x, room.x + room.width);
    const py = clampValue(y, room.y, room.y + room.depth);
    const d = Math.hypot(px - x, py - y);
    if (d < bestDist) {
      bestDist = d;
      best = { x: px, y: py };
    }
  }
  return best || { x, y };
}

// Snap a raw floor-plan point to nearby furniture anchors, otherwise to 1 cm.
// Works across any number of rooms: points are clamped to the room layout and
// every room corner is a snap target.
export function snapPoint(x, y, furniture, rooms, radius = 12) {
  const list = Array.isArray(rooms) ? rooms : [];
  const clamped = clampPointToRooms(x, y, list);
  const clampedX = clamped.x;
  const clampedY = clamped.y;

  let best = null;
  let bestDist = radius;

  const consider = (px, py, label) => {
    const d = Math.hypot(px - clampedX, py - clampedY);
    if (d < bestDist) {
      bestDist = d;
      best = { x: px, y: py, label };
    }
  };

  // Corners of every room are handy ruler endpoints too.
  for (const room of list) {
    consider(room.x, room.y, 'Room corner');
    consider(room.x + room.width, room.y, 'Room corner');
    consider(room.x, room.y + room.depth, 'Room corner');
    consider(room.x + room.width, room.y + room.depth, 'Room corner');
  }

  for (const item of furniture) {
    for (const anchor of getItemAnchors(item)) {
      consider(anchor.x, anchor.y, item.name);
    }
  }

  if (best) {
    return {
      x: round2(best.x),
      y: round2(best.y),
      snapped: true,
      label: best.label,
    };
  }

  const rounded = clampPointToRooms(Math.round(clampedX), Math.round(clampedY), list);
  return {
    x: rounded.x,
    y: rounded.y,
    snapped: false,
    label: null,
  };
}

// Constrain a point to 45-degree steps around a start point (used while Shift is held).
export function applyAngleLock(start, point, stepDegrees = 45) {
  const dx = point.x - start.x;
  const dy = point.y - start.y;
  const len = Math.hypot(dx, dy);
  if (len < 0.001) return { ...point };
  const step = (stepDegrees * Math.PI) / 180;
  const angle = Math.round(Math.atan2(dy, dx) / step) * step;
  return {
    x: start.x + Math.cos(angle) * len,
    y: start.y + Math.sin(angle) * len,
  };
}

// Closest points between two 2D segments (Ericson, Real-Time Collision Detection).
function closestPointsOnSegments(p1, q1, p2, q2) {
  const d1x = q1.x - p1.x;
  const d1y = q1.y - p1.y;
  const d2x = q2.x - p2.x;
  const d2y = q2.y - p2.y;
  const rx = p1.x - p2.x;
  const ry = p1.y - p2.y;

  const a = d1x * d1x + d1y * d1y;
  const e = d2x * d2x + d2y * d2y;
  const f = d2x * rx + d2y * ry;
  const EPS = 1e-9;

  let s;
  let t;

  if (a <= EPS && e <= EPS) {
    s = 0;
    t = 0;
  } else if (a <= EPS) {
    s = 0;
    t = clampValue(f / e, 0, 1);
  } else {
    const c = d1x * rx + d1y * ry;
    if (e <= EPS) {
      t = 0;
      s = clampValue(-c / a, 0, 1);
    } else {
      const b = d1x * d2x + d1y * d2y;
      const denom = a * e - b * b;
      if (denom > EPS) {
        s = clampValue((b * f - c * e) / denom, 0, 1);
      } else {
        s = 0;
      }
      t = (b * s + f) / e;
      if (t < 0) {
        t = 0;
        s = clampValue(-c / a, 0, 1);
      } else if (t > 1) {
        t = 1;
        s = clampValue((b - c) / a, 0, 1);
      }
    }
  }

  const c1 = { x: p1.x + d1x * s, y: p1.y + d1y * s };
  const c2 = { x: p2.x + d2x * t, y: p2.y + d2y * t };
  return { a: c1, b: c2, distance: Math.hypot(c2.x - c1.x, c2.y - c1.y) };
}

// Separating Axis Theorem for two convex polygons.
// Returns true only when they overlap with positive area (touching is not overlap).
function polygonsOverlap(polyA, polyB, epsilon = 0.05) {
  for (const poly of [polyA, polyB]) {
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i];
      const q = poly[(i + 1) % poly.length];
      const ex = q.x - p.x;
      const ey = q.y - p.y;
      // Normal of the edge; no need to normalise for interval tests.
      const nx = -ey;
      const ny = ex;

      let minA = Infinity;
      let maxA = -Infinity;
      let minB = Infinity;
      let maxB = -Infinity;

      for (const v of polyA) {
        const proj = v.x * nx + v.y * ny;
        if (proj < minA) minA = proj;
        if (proj > maxA) maxA = proj;
      }
      for (const v of polyB) {
        const proj = v.x * nx + v.y * ny;
        if (proj < minB) minB = proj;
        if (proj > maxB) maxB = proj;
      }

      const overlap = Math.min(maxA, maxB) - Math.max(minA, minB);
      if (overlap <= epsilon) return false;
    }
  }
  return true;
}

// Minimum gap between the two items' footprints (0 when touching or overlapping).
// a/b are the closest points on each item's outline, or the item centers on overlap.
export function measureItems(itemA, itemB) {
  const polyA = getItemPolygon(itemA);
  const polyB = getItemPolygon(itemB);
  const centerA = getItemCenter(itemA);
  const centerB = getItemCenter(itemB);

  if (polygonsOverlap(polyA, polyB)) {
    return { distance: 0, a: centerA, b: centerB, overlap: true };
  }

  let best = null;
  for (let i = 0; i < polyA.length; i++) {
    const a1 = polyA[i];
    const a2 = polyA[(i + 1) % polyA.length];
    for (let j = 0; j < polyB.length; j++) {
      const b1 = polyB[j];
      const b2 = polyB[(j + 1) % polyB.length];
      const result = closestPointsOnSegments(a1, a2, b1, b2);
      if (!best || result.distance < best.distance) {
        best = result;
      }
    }
  }

  return {
    distance: best ? best.distance : distanceBetween(centerA, centerB),
    a: best ? best.a : centerA,
    b: best ? best.b : centerB,
    overlap: false,
  };
}

// Resolve a stored measurement into concrete endpoints and a live distance.
// Furniture measurements follow the items as they are moved or rotated.
export function getMeasurementResult(measurement, furniture) {
  if (!measurement) return null;

  if (measurement.type === 'ruler') {
    const a = { x: measurement.x1, y: measurement.y1 };
    const b = { x: measurement.x2, y: measurement.y2 };
    return {
      type: 'ruler',
      a,
      b,
      distance: distanceBetween(a, b),
      overlap: false,
    };
  }

  if (measurement.type === 'furniture') {
    const itemA = furniture.find(item => item.id === measurement.itemA);
    const itemB = furniture.find(item => item.id === measurement.itemB);
    if (!itemA || !itemB) return null;
    return {
      type: 'furniture',
      itemA,
      itemB,
      ...measureItems(itemA, itemB),
    };
  }

  return null;
}
