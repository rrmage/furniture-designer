// Pure 2D canvas texture painters, upload processing, and metadata helpers.
// Kept free of Three.js imports so the 2D floor plan and UI panels stay lightweight.
import { FLOOR_TEXTURES, TEXTURES, WALL_TEXTURES } from './primitives';

// Procedural material maps generated on a 2D canvas and cached per material name.
// The maps are mostly white with darker/lighter details so that the material
// color (meshStandardMaterial.color) tints them.


export function hashString(str) {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function mulberry32(seed) {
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

export function drawSmooth(ctx, size, rand) {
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

function drawHerringbone(ctx, size, rand) {
  fillBase(ctx, '#ececec');
  const plankW = size / 8;
  const plankL = plankW * 2;
  ctx.save();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = 'rgba(30,30,30,0.34)';
  for (let row = -2; row < 12; row += 1) {
    for (let col = -2; col < 12; col += 1) {
      const even = (row + col) % 2 === 0;
      const x = col * plankW;
      const y = row * plankW;
      const lum = Math.round(228 + (rand() - 0.5) * 32);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(even ? Math.PI / 4 : -Math.PI / 4);
      ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
      ctx.fillRect(0, 0, plankL, plankW * 0.5);
      // Subtle grain inside plank
      for (let g = 0; g < 4; g += 1) {
        const gy = (g + 0.5) * (plankW * 0.5 / 4);
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(plankL, gy);
        ctx.strokeStyle = `rgba(40,40,40,${(0.05 + rand() * 0.07).toFixed(3)})`;
        ctx.lineWidth = 0.7;
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(25,25,25,0.32)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(0, 0, plankL, plankW * 0.5);
      ctx.restore();
    }
  }
  ctx.restore();
}

function drawTerrazzo(ctx, size, rand) {
  fillBase(ctx, '#f2f2f2');
  const chipShades = ['#c7c7c7', '#9f9f9f', '#787878', '#dedede', '#5c5c5c', '#b5b5b5'];
  for (let i = 0; i < 160; i += 1) {
    const cx = rand() * size;
    const cy = rand() * size;
    const r = 2 + rand() * 8;
    const sides = 3 + Math.floor(rand() * 4);
    ctx.beginPath();
    for (let s = 0; s < sides; s += 1) {
      const ang = (s / sides) * Math.PI * 2 + (rand() - 0.5) * 0.6;
      const rad = r * (0.6 + rand() * 0.6);
      const px = cx + Math.cos(ang) * rad;
      const py = cy + Math.sin(ang) * rad;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = chipShades[Math.floor(rand() * chipShades.length)];
    ctx.globalAlpha = 0.4 + rand() * 0.45;
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawGeometric(ctx, size) {
  fillBase(ctx, '#f4f4f4');
  const cells = 4;
  const step = size / cells;
  for (let y = 0; y < cells; y += 1) {
    for (let x = 0; x < cells; x += 1) {
      const cx = (x + 0.5) * step;
      const cy = (y + 0.5) * step;
      ctx.strokeStyle = 'rgba(40,40,40,0.3)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x * step, y * step, step, step);

      // Diamond motif
      ctx.beginPath();
      ctx.moveTo(cx, y * step + step * 0.12);
      ctx.lineTo(x * step + step * 0.88, cy);
      ctx.lineTo(cx, y * step + step * 0.88);
      ctx.lineTo(x * step + step * 0.12, cy);
      ctx.closePath();
      ctx.fillStyle = (x + y) % 2 === 0 ? 'rgba(65,65,65,0.16)' : 'rgba(65,65,65,0.08)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(45,45,45,0.35)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Inner star dot
      ctx.beginPath();
      ctx.arc(cx, cy, step * 0.13, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(50,50,50,0.28)';
      ctx.fill();
    }
  }
}

function drawSubway(ctx, size, rand) {
  fillBase(ctx, '#d4d4d4');
  const rows = 8;
  const cols = 4;
  const rh = size / rows;
  const cw = size / cols;
  const grout = 2.6;
  for (let r = 0; r < rows; r += 1) {
    const shift = r % 2 === 1 ? -cw / 2 : 0;
    for (let c = -1; c <= cols; c += 1) {
      const lum = Math.round(244 + (rand() - 0.5) * 14);
      ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
      ctx.fillRect(c * cw + shift + grout / 2, r * rh + grout / 2, cw - grout, rh - grout);
      // Slight bevel highlight
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      ctx.strokeRect(c * cw + shift + grout, r * rh + grout, cw - grout * 2, rh - grout * 2);
    }
  }
}

function drawBrick(ctx, size, rand) {
  fillBase(ctx, '#c8c8c8');
  const rows = 8;
  const cols = 4;
  const rh = size / rows;
  const cw = size / cols;
  const mortar = 3.2;
  for (let r = 0; r < rows; r += 1) {
    const shift = r % 2 === 1 ? -cw / 2 : 0;
    for (let c = -1; c <= cols; c += 1) {
      const lum = Math.round(212 + (rand() - 0.5) * 44);
      const bx = c * cw + shift + mortar / 2;
      const by = r * rh + mortar / 2;
      const bw = cw - mortar;
      const bh = rh - mortar;
      ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
      ctx.fillRect(bx, by, bw, bh);
      for (let i = 0; i < 40; i += 1) {
        ctx.fillStyle = `rgba(30,30,30,${(0.03 + rand() * 0.08).toFixed(3)})`;
        ctx.fillRect(bx + rand() * bw, by + rand() * bh, 2, 2);
      }
    }
  }
}

function drawCane(ctx, size) {
  fillBase(ctx, '#d4d4d4');
  const step = 24;
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      ctx.strokeStyle = 'rgba(250,250,250,0.92)';
      ctx.lineWidth = 4;
      ctx.strokeRect(x + 2, y + 2, step - 4, step - 4);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + step, y + step);
      ctx.moveTo(x + step, y);
      ctx.lineTo(x, y + step);
      ctx.strokeStyle = 'rgba(240,240,240,0.75)';
      ctx.lineWidth = 2.6;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(x + step / 2, y + step / 2, step * 0.2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(55,55,55,0.48)';
      ctx.fill();
    }
  }
}

function drawSlats(ctx, size, rand) {
  fillBase(ctx, '#707070');
  const slats = 12;
  const pitch = size / slats;
  const gap = pitch * 0.22;
  for (let i = 0; i < slats; i += 1) {
    const x = i * pitch;
    const lum = Math.round(230 + (rand() - 0.5) * 28);
    ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
    ctx.fillRect(x, 0, pitch - gap, size);
    // Highlight & side edge for depth
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(x, 0, 2, size);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(x + pitch - gap - 2, 0, 2, size);
  }
}

function drawTravertine(ctx, size, rand) {
  fillBase(ctx, '#f2f2f2');
  const tiles = 2;
  const tw = size / tiles;
  for (let ty = 0; ty < tiles; ty += 1) {
    for (let tx = 0; tx < tiles; tx += 1) {
      const lum = Math.round(240 + (rand() - 0.5) * 18);
      ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
      ctx.fillRect(tx * tw, ty * tw, tw, tw);
      for (let i = 0; i < 45; i += 1) {
        const y = ty * tw + rand() * tw;
        ctx.fillStyle = `rgba(90,90,90,${(0.03 + rand() * 0.08).toFixed(3)})`;
        ctx.fillRect(tx * tw + rand() * tw * 0.3, y, tw * (0.3 + rand() * 0.7), 1 + rand() * 2.5);
      }
      ctx.strokeStyle = 'rgba(50,50,50,0.26)';
      ctx.lineWidth = 2;
      ctx.strokeRect(tx * tw, ty * tw, tw, tw);
    }
  }
}

function drawTile(ctx, size, rand) {
  fillBase(ctx, '#c8c8c8');
  const count = 4;
  const step = size / count;
  const grout = 2.8;
  for (let y = 0; y < count; y += 1) {
    for (let x = 0; x < count; x += 1) {
      const lum = Math.round(238 + (rand() - 0.5) * 18);
      ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
      ctx.fillRect(x * step + grout / 2, y * step + grout / 2, step - grout, step - grout);
      for (let s = 0; s < 18; s += 1) {
        ctx.fillStyle = `rgba(80,80,80,${(0.015 + rand() * 0.03).toFixed(3)})`;
        ctx.fillRect(x * step + rand() * step, y * step + rand() * step, 4 + rand() * 8, 2 + rand() * 6);
      }
    }
  }
}

function drawCarpet(ctx, size, rand) {
  fillBase(ctx, '#e8e8e8');
  for (let i = 0; i < 6500; i += 1) {
    const lum = Math.round(185 + rand() * 65);
    ctx.fillStyle = `rgba(${lum},${lum},${lum},0.48)`;
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }
  for (let y = 0; y < size; y += 6) {
    ctx.fillStyle = 'rgba(0,0,0,0.04)';
    ctx.fillRect(0, y, size, 1.5);
  }
}

function drawLinen(ctx, size, rand) {
  fillBase(ctx, '#f4f4f4');
  for (let x = 0; x < size; x += 4) {
    ctx.fillStyle = `rgba(60,60,60,${(0.03 + rand() * 0.05).toFixed(3)})`;
    ctx.fillRect(x, 0, 1.2, size);
  }
  for (let y = 0; y < size; y += 4) {
    ctx.fillStyle = `rgba(60,60,60,${(0.03 + rand() * 0.05).toFixed(3)})`;
    ctx.fillRect(0, y, size, 1.2);
  }
}

export function drawPlaster(ctx, size, rand) {
  fillBase(ctx, '#f6f6f6');
  for (let i = 0; i < 65; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 14 + rand() * 38;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(90,90,90,${(0.018 + rand() * 0.025).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(90,90,90,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 900; i += 1) {
    ctx.fillStyle = `rgba(70,70,70,${(0.015 + rand() * 0.03).toFixed(3)})`;
    ctx.fillRect(rand() * size, rand() * size, 1.2, 1.2);
  }
}

export const PAINTERS = {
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
  herringbone: drawHerringbone,
  terrazzo: drawTerrazzo,
  geometric: drawGeometric,
  subway: drawSubway,
  brick: drawBrick,
  cane: drawCane,
  slats: drawSlats,
  travertine: drawTravertine,
  tile: drawTile,
  carpet: drawCarpet,
  linen: drawLinen,
  plaster: drawPlaster,
};

export function getMaterialBumpScale(materialName) {
  const textureDef = TEXTURES.find(t => t.name === materialName);
  if (!textureDef) return 0;
  switch (textureDef.pattern) {
    case 'wood':
    case 'fabric':
    case 'leather':
    case 'herringbone':
    case 'brick':
    case 'slats':
    case 'cane':
    case 'carpet':
      return 1.2;
    case 'concrete':
    case 'granite':
    case 'travertine':
    case 'tile':
    case 'subway':
    case 'geometric':
      return 0.8;
    case 'terrazzo':
    case 'linen':
      return 0.55;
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

export function drawHardwoodFloor(colorCtx, bumpCtx, size, rand, evening) {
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

export function drawNeutralHardwoodFloor(colorCtx, bumpCtx, size, rand) {
  const plankRows = 8;
  const rowH = size / plankRows;

  colorCtx.fillStyle = '#efefef';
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
      const lum = Math.round(234 + (rand() - 0.5) * 28);
      colorCtx.fillStyle = `rgb(${lum},${lum},${lum})`;
      colorCtx.fillRect(x0, y, w, rowH);

      const bVal = Math.round(205 + (rand() - 0.5) * 26);
      bumpCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bumpCtx.fillRect(x0, y, w, rowH);

      // Subtle wood grain streaks inside each plank
      for (let g = 0; g < 16; g += 1) {
        const gy = y + rand() * rowH;
        const alpha = (0.045 + rand() * 0.085).toFixed(3);
        colorCtx.beginPath();
        colorCtx.moveTo(x0, gy);
        colorCtx.bezierCurveTo(
          x0 + w * 0.33, gy + (rand() - 0.5) * 5,
          x0 + w * 0.66, gy + (rand() - 0.5) * 5,
          x0 + w, gy + (rand() - 0.5) * 3
        );
        colorCtx.strokeStyle = `rgba(30,30,30,${alpha})`;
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
      colorCtx.fillStyle = 'rgba(20,20,20,0.3)';
      colorCtx.fillRect(x0, y, 1.5, rowH);
      bumpCtx.fillStyle = '#404040';
      bumpCtx.fillRect(x0, y, 1.5, rowH);
    }

    // Horizontal plank seam
    colorCtx.fillStyle = 'rgba(20,20,20,0.34)';
    colorCtx.fillRect(0, y, size, 1.6);
    bumpCtx.fillStyle = '#383838';
    bumpCtx.fillRect(0, y, size, 1.8);
  }
}

const surfaceDataUrlCache = new Map();

/**
 * Generate a cached grayscale PNG data URL for built-in floor/wall textures
 * (used by the 2D SVG floor plan so texture selections apply immediately in 2D too).
 */
export function getSurfaceTextureDataUrl(surfaceId, kind = 'floor') {
  const list = kind === 'wall' ? WALL_TEXTURES : FLOOR_TEXTURES;
  const def = list.find((item) => item.id === surfaceId) || list[0];
  const key = `${kind}:${def.id}`;
  if (surfaceDataUrlCache.has(key)) return surfaceDataUrlCache.get(key);

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (def.pattern === 'hardwood') {
    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = size;
    bumpCanvas.height = size;
    drawNeutralHardwoodFloor(ctx, bumpCanvas.getContext('2d'), size, mulberry32(hashString(`surface:${key}`)));
  } else {
    const painter = PAINTERS[def.pattern] || drawPlaster;
    painter(ctx, size, mulberry32(hashString(`surface:${key}`)));
  }

  const dataUrl = canvas.toDataURL('image/png');
  surfaceDataUrlCache.set(key, dataUrl);
  return dataUrl;
}

const ALLOWED_IMAGE_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/svg+xml',
  'image/gif',
]);

/**
 * Validate and resize an uploaded image file (max 1024px) so custom patterns
 * look crisp in 3D while storing efficiently as binary Blobs in IndexedDB.
 */
export function processUploadedTexture(file, maxSize = 1024) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('No file selected.'));
      return;
    }
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      reject(new Error('Please upload a PNG, JPG, WEBP, GIF, or SVG image.'));
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      reject(new Error('Image is too large. Please choose a file under 8 MB.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Could not decode the selected image.'));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width || 1, img.height || 1));
        const width = Math.max(1, Math.round((img.width || maxSize) * scale));
        const height = Math.max(1, Math.round((img.height || maxSize) * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        const isOpaqueFormat = file.type === 'image/jpeg';
        const outMime = isOpaqueFormat ? 'image/jpeg' : 'image/png';
        const dataUrl = canvas.toDataURL(outMime, isOpaqueFormat ? 0.84 : 0.9);
        const rawName = (file.name || 'Pattern').replace(/\.[^.]+$/, '').trim();
        resolve({
          name: rawName.slice(0, 28) || 'Custom Pattern',
          dataUrl,
        });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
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
