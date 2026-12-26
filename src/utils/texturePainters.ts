import { FLOOR_TEXTURES, TEXTURES, WALL_TEXTURES } from './primitives';

export type RandomFn = () => number;
export type PatternPainter = (ctx: CanvasRenderingContext2D, size: number, rand: RandomFn) => void;

export function hashString(str: string): number {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function mulberry32(seed: number): RandomFn {
  let a = seed;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const fillBase = (ctx: CanvasRenderingContext2D, size: number, color = '#ffffff') => {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, size, size);
};

function drawWood(ctx: CanvasRenderingContext2D, size: number, rand: RandomFn) {
  fillBase(ctx, size);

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

  for (let i = 0; i < 700; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle = `rgba(0,0,0,${(0.03 + rand() * 0.07).toFixed(3)})`;
    ctx.fillRect(x, y, 1, 1 + rand() * 2);
  }
}

function drawBrushed(ctx: CanvasRenderingContext2D, size: number, rand: RandomFn) {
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
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, 'rgba(0,0,0,0.05)');
  grad.addColorStop(0.45, 'rgba(0,0,0,0)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.06)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
}

function drawPolished(ctx: CanvasRenderingContext2D, size: number, rand: RandomFn) {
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

function drawMetal(ctx: CanvasRenderingContext2D, size: number, rand: RandomFn) {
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

function drawFabric(ctx: CanvasRenderingContext2D, size: number, rand: RandomFn) {
  fillBase(ctx, size);
  const step = 6;

  for (let x = 0; x < size; x += step) {
    ctx.fillStyle = `rgba(0,0,0,${(0.045 + rand() * 0.045).toFixed(3)})`;
    ctx.fillRect(x, 0, 1.6, size);
  }
  for (let y = 0; y < size; y += step) {
    ctx.fillStyle = `rgba(0,0,0,${(0.035 + rand() * 0.04).toFixed(3)})`;
    ctx.fillRect(0, y, size, 1.4);
  }
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      if (rand() > 0.5) {
        const ox = (y / step) % 2 === 0 ? 0 : step / 2;
        ctx.fillStyle = `rgba(255,255,255,${(0.18 + rand() * 0.22).toFixed(3)})`;
        ctx.fillRect(x + ox + 1, y + 1, 2.4, 2.4);
      }
    }
  }
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = `rgba(0,0,0,${(0.02 + rand() * 0.04).toFixed(3)})`;
    ctx.fillRect(rand() * size, rand() * size, 1, 1);
  }
}

function drawLeather(ctx: CanvasRenderingContext2D, size: number, rand: RandomFn) {
  fillBase(ctx, size, '#fbfbfb');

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

export function drawSmooth(ctx: CanvasRenderingContext2D, size: number, rand: RandomFn) {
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

function drawGlass(ctx: CanvasRenderingContext2D, size: number, rand: RandomFn) {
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

function drawMarble(ctx: CanvasRenderingContext2D, size: number, rand: RandomFn) {
  fillBase(ctx, size);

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

  const drawVein = (width: number, alpha: number, branch: boolean) => {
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

function drawGranite(ctx: CanvasRenderingContext2D, size: number, rand: RandomFn) {
  fillBase(ctx, size, '#f2f2f2');

  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = `rgba(255,255,255,${(0.35 + rand() * 0.5).toFixed(3)})`;
    const r = 0.6 + rand() * 2.2;
    ctx.beginPath();
    ctx.arc(rand() * size, rand() * size, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = `rgba(0,0,0,${(0.08 + rand() * 0.3).toFixed(3)})`;
    const r = 0.5 + rand() * 2.5;
    ctx.beginPath();
    ctx.arc(rand() * size, rand() * size, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 180; i++) {
    ctx.fillStyle = `rgba(0,0,0,${(0.12 + rand() * 0.15).toFixed(3)})`;
    const r = 3 + rand() * 6;
    ctx.beginPath();
    ctx.ellipse(rand() * size, rand() * size, r, r * (0.5 + rand() * 0.4), rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawConcrete(ctx: CanvasRenderingContext2D, size: number, rand: RandomFn) {
  fillBase(ctx, size, '#f4f4f4');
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
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = `rgba(0,0,0,${(0.03 + rand() * 0.12).toFixed(3)})`;
    const r = 0.4 + rand() * 1.4;
    ctx.beginPath();
    ctx.arc(rand() * size, rand() * size, r, 0, Math.PI * 2);
    ctx.fill();
  }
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

function drawHerringbone(ctx: CanvasRenderingContext2D, size: number, rand: RandomFn) {
  fillBase(ctx, size, '#ececec');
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

function drawTerrazzo(ctx: CanvasRenderingContext2D, size: number, rand: RandomFn) {
  fillBase(ctx, size, '#f2f2f2');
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

function drawGeometric(ctx: CanvasRenderingContext2D, size: number) {
  fillBase(ctx, size, '#f4f4f4');
  const cells = 4;
  const step = size / cells;
  for (let y = 0; y < cells; y += 1) {
    for (let x = 0; x < cells; x += 1) {
      const cx = (x + 0.5) * step;
      const cy = (y + 0.5) * step;
      ctx.strokeStyle = 'rgba(40,40,40,0.3)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x * step, y * step, step, step);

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

      ctx.beginPath();
      ctx.arc(cx, cy, step * 0.13, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(50,50,50,0.28)';
      ctx.fill();
    }
  }
}

function drawSubway(ctx: CanvasRenderingContext2D, size: number, rand: RandomFn) {
  fillBase(ctx, size, '#d4d4d4');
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
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      ctx.strokeRect(c * cw + shift + grout, r * rh + grout, cw - grout * 2, rh - grout * 2);
    }
  }
}

function drawBrick(ctx: CanvasRenderingContext2D, size: number, rand: RandomFn) {
  fillBase(ctx, size, '#c8c8c8');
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

function drawCane(ctx: CanvasRenderingContext2D, size: number) {
  fillBase(ctx, size, '#d4d4d4');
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

function drawSlats(ctx: CanvasRenderingContext2D, size: number, rand: RandomFn) {
  fillBase(ctx, size, '#707070');
  const slats = 12;
  const pitch = size / slats;
  const gap = pitch * 0.22;
  for (let i = 0; i < slats; i += 1) {
    const x = i * pitch;
    const lum = Math.round(230 + (rand() - 0.5) * 28);
    ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
    ctx.fillRect(x, 0, pitch - gap, size);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(x, 0, 2, size);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(x + pitch - gap - 2, 0, 2, size);
  }
}

function drawTravertine(ctx: CanvasRenderingContext2D, size: number, rand: RandomFn) {
  fillBase(ctx, size, '#f2f2f2');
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

function drawTile(ctx: CanvasRenderingContext2D, size: number, rand: RandomFn) {
  fillBase(ctx, size, '#c8c8c8');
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

function drawCarpet(ctx: CanvasRenderingContext2D, size: number, rand: RandomFn) {
  fillBase(ctx, size, '#e8e8e8');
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

function drawLinen(ctx: CanvasRenderingContext2D, size: number, rand: RandomFn) {
  fillBase(ctx, size, '#f4f4f4');
  for (let x = 0; x < size; x += 4) {
    ctx.fillStyle = `rgba(60,60,60,${(0.03 + rand() * 0.05).toFixed(3)})`;
    ctx.fillRect(x, 0, 1.2, size);
  }
  for (let y = 0; y < size; y += 4) {
    ctx.fillStyle = `rgba(60,60,60,${(0.03 + rand() * 0.05).toFixed(3)})`;
    ctx.fillRect(0, y, size, 1.2);
  }
}

export function drawPlaster(ctx: CanvasRenderingContext2D, size: number, rand: RandomFn) {
  fillBase(ctx, size, '#f6f6f6');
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

function drawChevron(ctx: CanvasRenderingContext2D, size: number, rand: RandomFn) {
  fillBase(ctx, size, '#e8e4dc');
  const cols = 4;
  const colW = size / cols;
  const rowH = size / 8;
  for (let r = -2; r < 10; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const dir = c % 2 === 0 ? 1 : -1;
      const x0 = c * colW;
      const y0 = r * rowH;
      const slant = rowH * 0.65 * dir;
      const lum = Math.round(218 + (rand() - 0.5) * 34);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0 + colW, y0 + slant);
      ctx.lineTo(x0 + colW, y0 + slant + rowH);
      ctx.lineTo(x0, y0 + rowH);
      ctx.closePath();
      ctx.fillStyle = `rgb(${lum},${lum - 2},${lum - 5})`;
      ctx.fill();

      ctx.save();
      ctx.clip();
      for (let g = 0; g < 6; g += 1) {
        const gy = y0 + (g / 6) * rowH;
        ctx.beginPath();
        ctx.moveTo(x0, gy);
        ctx.lineTo(x0 + colW, gy + slant);
        ctx.strokeStyle = `rgba(35,28,20,${(0.05 + rand() * 0.08).toFixed(3)})`;
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
      ctx.restore();
      ctx.strokeStyle = 'rgba(28,22,16,0.34)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }
}

function drawFlutedWood(ctx: CanvasRenderingContext2D, size: number, rand: RandomFn) {
  fillBase(ctx, size, '#b8b8b8');
  const ribs = 16;
  const pitch = size / ribs;
  for (let i = 0; i < ribs; i += 1) {
    const x = i * pitch;
    const grad = ctx.createLinearGradient(x, 0, x + pitch, 0);
    grad.addColorStop(0, '#5a5a5a');
    grad.addColorStop(0.18, '#dcdcdc');
    grad.addColorStop(0.5, '#f8f8f8');
    grad.addColorStop(0.82, '#d2d2d2');
    grad.addColorStop(1, '#525252');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, pitch, size);
    for (let g = 0; g < 8; g += 1) {
      const gx = x + rand() * pitch;
      ctx.fillStyle = `rgba(30,25,20,${(0.04 + rand() * 0.06).toFixed(3)})`;
      ctx.fillRect(gx, 0, 0.8, size);
    }
  }
}

function drawCharredWood(ctx: CanvasRenderingContext2D, size: number, rand: RandomFn) {
  fillBase(ctx, size, '#c8c8c8');
  const planks = 6;
  const pw = size / planks;
  for (let p = 0; p < planks; p += 1) {
    const x = p * pw;
    const lum = Math.round(182 + (rand() - 0.5) * 40);
    ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
    ctx.fillRect(x, 0, pw - 2, size);
    ctx.fillStyle = '#404040';
    ctx.fillRect(x + pw - 2, 0, 2, size);
    for (let i = 0; i < 65; i += 1) {
      const gx = x + rand() * (pw - 2);
      const gy = rand() * size;
      const gh = 8 + rand() * 34;
      ctx.fillStyle = `rgba(20,20,20,${(0.12 + rand() * 0.24).toFixed(3)})`;
      ctx.fillRect(gx, gy, 1.2 + rand() * 1.4, gh);
    }
  }
  for (let i = 0; i < 1200; i += 1) {
    ctx.fillStyle = `rgba(255,255,255,${(0.04 + rand() * 0.08).toFixed(3)})`;
    ctx.fillRect(rand() * size, rand() * size, 1.5, 3);
  }
}

function drawCalacatta(ctx: CanvasRenderingContext2D, size: number, rand: RandomFn) {
  fillBase(ctx, size, '#faf9f6');
  for (let i = 0; i < 18; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 24 + rand() * 58;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(170,162,150,${(0.04 + rand() * 0.05).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(170,162,150,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const drawGoldVein = (width: number, stroke: string) => {
    let x = -10;
    let y = rand() * size;
    ctx.beginPath();
    ctx.moveTo(x, y);
    while (x < size + 20) {
      const nx = x + 22 + rand() * 34;
      const ny = y + (rand() - 0.45) * 44;
      ctx.quadraticCurveTo((x + nx) / 2, (y + ny) / 2 + (rand() - 0.5) * 26, nx, ny);
      x = nx;
      y = ny;
    }
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.stroke();
  };
  for (let i = 0; i < 4; i += 1) drawGoldVein(5 + rand() * 6, 'rgba(130,126,120,0.14)');
  for (let i = 0; i < 6; i += 1) drawGoldVein(1.4 + rand() * 2.2, 'rgba(105,102,96,0.28)');
  for (let i = 0; i < 4; i += 1) drawGoldVein(1 + rand() * 1.4, 'rgba(182,146,84,0.42)');
}

function drawSplitSlate(ctx: CanvasRenderingContext2D, size: number, rand: RandomFn) {
  fillBase(ctx, size, '#bcbcbc');
  const rows = 8;
  const rh = size / rows;
  for (let r = 0; r < rows; r += 1) {
    let x = 0;
    while (x < size) {
      const w = 36 + rand() * 56;
      const lum = Math.round(180 + (rand() - 0.5) * 58);
      ctx.fillStyle = `rgb(${lum},${lum + 2},${lum + 4})`;
      ctx.fillRect(x + 1, r * rh + 1, w - 2, rh - 2);
      for (let s = 0; s < 14; s += 1) {
        const sy = r * rh + rand() * rh;
        ctx.fillStyle = `rgba(30,34,38,${(0.05 + rand() * 0.14).toFixed(3)})`;
        ctx.fillRect(x + 2, sy, w - 4, 1 + rand() * 2);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(x + 1, r * rh + 1, w - 2, 1.5);
      x += w;
    }
  }
}

function drawZellige(ctx: CanvasRenderingContext2D, size: number, rand: RandomFn) {
  fillBase(ctx, size, '#9da4a0');
  const count = 6;
  const step = size / count;
  const grout = 2.2;
  for (let y = 0; y < count; y += 1) {
    for (let x = 0; x < count; x += 1) {
      const lum = Math.round(212 + (rand() - 0.5) * 44);
      const tx = x * step + grout / 2;
      const ty = y * step + grout / 2;
      const ts = step - grout;
      ctx.fillStyle = `rgb(${lum - 6},${lum},${lum - 2})`;
      ctx.fillRect(tx, ty, ts, ts);
      const sheen = ctx.createLinearGradient(tx, ty, tx + ts, ty + ts);
      sheen.addColorStop(0, `rgba(255,255,255,${(0.18 + rand() * 0.22).toFixed(3)})`);
      sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
      sheen.addColorStop(1, `rgba(0,0,0,${(0.08 + rand() * 0.12).toFixed(3)})`);
      ctx.fillStyle = sheen;
      ctx.fillRect(tx, ty, ts, ts);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(tx + 1.5, ty + 1.5, ts - 3, ts - 3);
    }
  }
}

function drawHexagon(ctx: CanvasRenderingContext2D, size: number, rand: RandomFn) {
  fillBase(ctx, size, '#bcbcbc');
  const r = size / 10;
  const dx = r * 1.5;
  const dy = r * Math.sqrt(3);
  for (let col = -1; col < Math.ceil(size / dx) + 2; col += 1) {
    for (let row = -1; row < Math.ceil(size / dy) + 2; row += 1) {
      const cx = col * dx;
      const cy = row * dy + (col % 2 === 0 ? 0 : dy / 2);
      const lum = Math.round(236 + (rand() - 0.5) * 26);
      ctx.beginPath();
      for (let i = 0; i < 6; i += 1) {
        const ang = (Math.PI / 3) * i;
        const px = cx + (r - 1.6) * Math.cos(ang);
        const py = cy + (r - 1.6) * Math.sin(ang);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
}

function drawPorcelainGrid(ctx: CanvasRenderingContext2D, size: number, rand: RandomFn) {
  fillBase(ctx, size, '#9c9c9c');
  const count = 8;
  const step = size / count;
  const grout = 2;
  for (let y = 0; y < count; y += 1) {
    for (let x = 0; x < count; x += 1) {
      const lum = Math.round(240 + (rand() - 0.5) * 14);
      ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
      ctx.fillRect(x * step + grout / 2, y * step + grout / 2, step - grout, step - grout);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(x * step + grout / 2, y * step + grout / 2, step - grout, 1.2);
    }
  }
}

function drawBoucle(ctx: CanvasRenderingContext2D, size: number, rand: RandomFn) {
  fillBase(ctx, size, '#dedede');
  for (let i = 0; i < 2400; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 1.6 + rand() * 3.4;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    const dark = rand() > 0.45;
    ctx.fillStyle = dark
      ? `rgba(60,55,48,${(0.08 + rand() * 0.14).toFixed(3)})`
      : `rgba(255,255,255,${(0.35 + rand() * 0.35).toFixed(3)})`;
    ctx.fill();
  }
}

function drawTweed(ctx: CanvasRenderingContext2D, size: number, rand: RandomFn) {
  fillBase(ctx, size, '#e8e8e8');
  const step = 8;
  for (let y = -size; y < size * 2; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y + size * 0.5);
    ctx.strokeStyle = `rgba(35,35,35,${(0.14 + rand() * 0.1).toFixed(3)})`;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, y + size * 0.5);
    ctx.lineTo(size, y);
    ctx.strokeStyle = `rgba(255,255,255,${(0.3 + rand() * 0.25).toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  for (let i = 0; i < 2400; i += 1) {
    ctx.fillStyle = `rgba(0,0,0,${(0.03 + rand() * 0.08).toFixed(3)})`;
    ctx.fillRect(rand() * size, rand() * size, 1.5, 1.5);
  }
}

function drawAcousticFelt(ctx: CanvasRenderingContext2D, size: number, rand: RandomFn) {
  fillBase(ctx, size, '#5a5a5a');
  const ribs = 14;
  const pitch = size / ribs;
  const w = pitch * 0.68;
  for (let i = 0; i < ribs; i += 1) {
    const x = i * pitch;
    const lum = Math.round(212 + (rand() - 0.5) * 18);
    ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
    ctx.fillRect(x, 0, w, size);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(x, 0, 1.5, size);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(x + w - 1.5, 0, 1.5, size);
  }
  for (let i = 0; i < 3200; i += 1) {
    const lum = Math.round(130 + rand() * 90);
    ctx.fillStyle = `rgba(${lum},${lum},${lum},0.16)`;
    ctx.fillRect(rand() * size, rand() * size, 1.4, 1.4);
  }
}

function drawRibbedMetal(ctx: CanvasRenderingContext2D, size: number, rand: RandomFn) {
  fillBase(ctx, size, '#d4d4d4');
  const ribs = 20;
  const pitch = size / ribs;
  for (let i = 0; i < ribs; i += 1) {
    const x = i * pitch;
    const grad = ctx.createLinearGradient(x, 0, x + pitch, 0);
    grad.addColorStop(0, '#6c6c6c');
    grad.addColorStop(0.28, '#f9f9f9');
    grad.addColorStop(0.55, '#dcdcdc');
    grad.addColorStop(0.85, '#929292');
    grad.addColorStop(1, '#585858');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, pitch, size);
  }
  for (let i = 0; i < 420; i += 1) {
    const y = rand() * size;
    ctx.fillStyle = `rgba(255,255,255,${(0.04 + rand() * 0.08).toFixed(3)})`;
    ctx.fillRect(0, y, size, 0.8);
  }
}

function drawCorten(ctx: CanvasRenderingContext2D, size: number, rand: RandomFn) {
  fillBase(ctx, size, '#dcdcdc');
  for (let i = 0; i < 110; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 12 + rand() * 44;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    const dark = rand() > 0.4;
    grad.addColorStop(0, dark ? `rgba(75,38,22,${(0.14 + rand() * 0.16).toFixed(3)})` : `rgba(220,130,65,${(0.12 + rand() * 0.14).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 48; i += 1) {
    const x = rand() * size;
    ctx.fillStyle = `rgba(65,30,18,${(0.08 + rand() * 0.14).toFixed(3)})`;
    ctx.fillRect(x, rand() * size * 0.4, 2 + rand() * 6, 40 + rand() * 140);
  }
  ctx.strokeStyle = 'rgba(40,25,18,0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, size, size / 2);
  ctx.strokeRect(0, size / 2, size, size / 2);
}

function drawVenetianPlaster(ctx: CanvasRenderingContext2D, size: number, rand: RandomFn) {
  fillBase(ctx, size, '#f4f2ee');
  for (let i = 0; i < 55; i += 1) {
    const cx = rand() * size;
    const cy = rand() * size;
    const rx = 20 + rand() * 58;
    const ry = 10 + rand() * 34;
    const rot = (rand() - 0.5) * 1.4;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, rx);
    const tone = rand() > 0.5 ? 'rgba(255,255,255,0.45)' : 'rgba(130,122,110,0.14)';
    grad.addColorStop(0, tone);
    grad.addColorStop(1, 'rgba(130,122,110,0)');
    ctx.fillStyle = grad;
    ctx.scale(1, ry / rx);
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (let i = 0; i < 24; i += 1) {
    ctx.beginPath();
    const x = rand() * size;
    const y = rand() * size;
    ctx.arc(x, y, 22 + rand() * 44, rand() * Math.PI, rand() * Math.PI + 1.2);
    ctx.strokeStyle = `rgba(95,88,78,${(0.06 + rand() * 0.08).toFixed(3)})`;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
}

function drawLimewash(ctx: CanvasRenderingContext2D, size: number, rand: RandomFn) {
  fillBase(ctx, size, '#efefef');
  for (let i = 0; i < 90; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 18 + rand() * 54;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    const shade = rand() > 0.45 ? '115,108,98' : '255,255,255';
    grad.addColorStop(0, `rgba(${shade},${(0.06 + rand() * 0.12).toFixed(3)})`);
    grad.addColorStop(1, `rgba(${shade},0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 160; i += 1) {
    ctx.save();
    ctx.translate(rand() * size, rand() * size);
    ctx.rotate((rand() - 0.5) * 0.8);
    ctx.fillStyle = `rgba(95,90,82,${(0.025 + rand() * 0.045).toFixed(3)})`;
    ctx.fillRect(-20, -3, 40, 6);
    ctx.restore();
  }
}

function drawBoardConcrete(ctx: CanvasRenderingContext2D, size: number, rand: RandomFn) {
  fillBase(ctx, size, '#e8e8e8');
  const boards = 6;
  const bh = size / boards;
  for (let b = 0; b < boards; b += 1) {
    const y = b * bh;
    const lum = Math.round(224 + (rand() - 0.5) * 26);
    ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
    ctx.fillRect(0, y, size, bh - 2);
    ctx.fillStyle = '#848484';
    ctx.fillRect(0, y + bh - 2, size, 2);
    for (let g = 0; g < 16; g += 1) {
      const gy = y + rand() * (bh - 2);
      ctx.fillStyle = `rgba(60,60,60,${(0.03 + rand() * 0.06).toFixed(3)})`;
      ctx.fillRect(0, gy, size, 0.9);
    }
    // Form-tie holes
    for (const tx of [size * 0.25, size * 0.75]) {
      ctx.beginPath();
      ctx.arc(tx, y + bh / 2, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(55,55,55,0.45)';
      ctx.fill();
    }
  }
  for (let i = 0; i < 1500; i += 1) {
    ctx.fillStyle = `rgba(40,40,40,${(0.02 + rand() * 0.06).toFixed(3)})`;
    ctx.fillRect(rand() * size, rand() * size, 1.2, 1.2);
  }
}

export const PAINTERS: Record<string, PatternPainter> = {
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
  chevron: drawChevron,
  fluted_wood: drawFlutedWood,
  charred_wood: drawCharredWood,
  calacatta: drawCalacatta,
  split_slate: drawSplitSlate,
  zellige: drawZellige,
  hexagon: drawHexagon,
  porcelain_grid: drawPorcelainGrid,
  boucle: drawBoucle,
  tweed: drawTweed,
  acoustic_felt: drawAcousticFelt,
  ribbed_metal: drawRibbedMetal,
  corten: drawCorten,
  venetian_plaster: drawVenetianPlaster,
  limewash: drawLimewash,
  board_concrete: drawBoardConcrete,
};

export function getMaterialBumpScale(materialName: string): number {
  const textureDef = TEXTURES.find((t) => t.name === materialName);
  if (!textureDef) return 0;
  if (typeof textureDef.bumpScale === 'number') return textureDef.bumpScale;
  switch (textureDef.pattern) {
    case 'wood':
    case 'fabric':
    case 'leather':
    case 'herringbone':
    case 'brick':
    case 'slats':
    case 'cane':
    case 'carpet':
    case 'fluted_wood':
    case 'charred_wood':
    case 'split_slate':
    case 'boucle':
    case 'acoustic_felt':
      return 1.25;
    case 'concrete':
    case 'granite':
    case 'travertine':
    case 'tile':
    case 'subway':
    case 'geometric':
    case 'chevron':
    case 'zellige':
    case 'hexagon':
    case 'porcelain_grid':
    case 'tweed':
    case 'ribbed_metal':
    case 'corten':
    case 'board_concrete':
      return 0.9;
    case 'terrazzo':
    case 'linen':
    case 'limewash':
      return 0.55;
    case 'brushed':
    case 'metal':
    case 'venetian_plaster':
      return 0.38;
    case 'marble':
    case 'calacatta':
    case 'polished':
      return 0.22;
    case 'glass':
      return 0;
    default:
      return 0.25;
  }
}

/**
 * Generates a tangent-space OpenGL normal map canvas from any grayscale/color source canvas or image
 * using a 3×3 Sobel gradient operator. Seamless wrapping is preserved via modulo sampling.
 */
export function generateNormalCanvasFromSource(
  source: HTMLCanvasElement | HTMLImageElement,
  strength = 1.6,
  targetSize = 256
): HTMLCanvasElement {
  const work = document.createElement('canvas');
  work.width = targetSize;
  work.height = targetSize;
  const wCtx = work.getContext('2d');
  if (!wCtx) return work;
  wCtx.drawImage(source, 0, 0, targetSize, targetSize);

  const srcData = wCtx.getImageData(0, 0, targetSize, targetSize).data;
  const lum = new Float32Array(targetSize * targetSize);
  for (let i = 0; i < targetSize * targetSize; i += 1) {
    const idx = i * 4;
    lum[i] = (0.299 * srcData[idx] + 0.587 * srcData[idx + 1] + 0.114 * srcData[idx + 2]) / 255;
  }

  const out = document.createElement('canvas');
  out.width = targetSize;
  out.height = targetSize;
  const oCtx = out.getContext('2d');
  if (!oCtx) return out;
  const imgData = oCtx.createImageData(targetSize, targetSize);
  const dst = imgData.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % targetSize) + targetSize) % targetSize;
    const wy = ((y % targetSize) + targetSize) % targetSize;
    return lum[wy * targetSize + wx];
  };

  for (let y = 0; y < targetSize; y += 1) {
    for (let x = 0; x < targetSize; x += 1) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);

      const idx = (y * targetSize + x) * 4;
      dst[idx] = Math.round(((-dx * invLen) * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round(((-dy * invLen) * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round(((dz * invLen) * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }

  oCtx.putImageData(imgData, 0, 0);
  return out;
}

/**
 * Generates a linear roughness variation map from a source canvas: recessed/dark seams read rougher
 * while raised highlights retain a smoother specular response.
 */
export function generateRoughnessCanvasFromSource(
  source: HTMLCanvasElement | HTMLImageElement,
  contrast = 0.35,
  targetSize = 256
): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = targetSize;
  out.height = targetSize;
  const ctx = out.getContext('2d');
  if (!ctx) return out;
  ctx.drawImage(source, 0, 0, targetSize, targetSize);
  const imgData = ctx.getImageData(0, 0, targetSize, targetSize);
  const data = imgData.data;

  for (let i = 0; i < data.length; i += 4) {
    const lum = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
    const rough = Math.max(0.35, Math.min(1, 1 - (lum - 0.5) * contrast));
    const byte = Math.round(rough * 255);
    data[i] = byte;
    data[i + 1] = byte;
    data[i + 2] = byte;
    data[i + 3] = 255;
  }

  ctx.putImageData(imgData, 0, 0);
  return out;
}

export function drawHardwoodFloor(
  colorCtx: CanvasRenderingContext2D,
  bumpCtx: CanvasRenderingContext2D,
  size: number,
  rand: RandomFn,
  evening: boolean
) {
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

      colorCtx.fillStyle = 'rgba(55,35,20,0.28)';
      colorCtx.fillRect(x0, y, 1.5, rowH);
      bumpCtx.fillStyle = '#404040';
      bumpCtx.fillRect(x0, y, 1.5, rowH);
    }

    colorCtx.fillStyle = 'rgba(55,35,20,0.32)';
    colorCtx.fillRect(0, y, size, 1.6);
    bumpCtx.fillStyle = '#383838';
    bumpCtx.fillRect(0, y, size, 1.8);
  }
}

export function drawNeutralHardwoodFloor(
  colorCtx: CanvasRenderingContext2D,
  bumpCtx: CanvasRenderingContext2D,
  size: number,
  rand: RandomFn
) {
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

      colorCtx.fillStyle = 'rgba(20,20,20,0.3)';
      colorCtx.fillRect(x0, y, 1.5, rowH);
      bumpCtx.fillStyle = '#404040';
      bumpCtx.fillRect(x0, y, 1.5, rowH);
    }

    colorCtx.fillStyle = 'rgba(20,20,20,0.34)';
    colorCtx.fillRect(0, y, size, 1.6);
    bumpCtx.fillStyle = '#383838';
    bumpCtx.fillRect(0, y, size, 1.8);
  }
}

const surfaceDataUrlCache = new Map<string, string>();

export function getSurfaceTextureDataUrl(surfaceId: string, kind: 'floor' | 'wall' = 'floor'): string {
  const list = kind === 'wall' ? WALL_TEXTURES : FLOOR_TEXTURES;
  const def = list.find((item) => item.id === surfaceId) || list[0];
  const key = `${kind}:${def.id}`;
  const existing = surfaceDataUrlCache.get(key);
  if (existing) return existing;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  if (def.pattern === 'hardwood') {
    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = size;
    bumpCanvas.height = size;
    drawNeutralHardwoodFloor(ctx, bumpCanvas.getContext('2d')!, size, mulberry32(hashString(`surface:${key}`)));
  } else {
    const painter = PAINTERS[def.pattern] || drawPlaster;
    painter(ctx, size, mulberry32(hashString(`surface:${key}`)));
  }

  const dataUrl = canvas.toDataURL('image/png');
  surfaceDataUrlCache.set(key, dataUrl);
  return dataUrl;
}

const furnitureDataUrlCache = new Map<string, string>();

/**
 * Generates a tinted thumbnail data URL for a furniture material swatch so UI pickers
 * display real procedural grain/tile/weave patterns instead of flat color squares.
 */
export function getFurnitureTextureDataUrl(materialName: string): string {
  const existing = furnitureDataUrlCache.get(materialName);
  if (existing) return existing;

  const def = TEXTURES.find((t) => t.name === materialName);
  if (!def) return '';

  const size = 128;
  const patternCanvas = document.createElement('canvas');
  patternCanvas.width = size;
  patternCanvas.height = size;
  const pCtx = patternCanvas.getContext('2d');
  if (pCtx) {
    const painter = PAINTERS[def.pattern] || drawSmooth;
    painter(pCtx, size, mulberry32(hashString(def.name)));
  }

  const out = document.createElement('canvas');
  out.width = size;
  out.height = size;
  const ctx = out.getContext('2d');
  if (!ctx) return '';
  ctx.fillStyle = def.color;
  ctx.fillRect(0, 0, size, size);
  ctx.globalCompositeOperation = 'multiply';
  ctx.drawImage(patternCanvas, 0, 0, size, size);
  ctx.globalCompositeOperation = 'source-over';
  if (def.transparent) {
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(0, 0, size, size);
  }

  const dataUrl = out.toDataURL('image/png');
  furnitureDataUrlCache.set(materialName, dataUrl);
  return dataUrl;
}

const ALLOWED_IMAGE_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/svg+xml',
  'image/gif',
]);

export function processUploadedTexture(
  file: File,
  maxSize = 1024
): Promise<{ name: string; dataUrl: string }> {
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
        const ctx = canvas.getContext('2d')!;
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
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export function getItemMaterialName(item: { material?: unknown; color?: string }): string | null {
  if (typeof item.material === 'string' && TEXTURES.some((t) => t.name === item.material)) {
    return item.material;
  }
  if (!item.color) return null;
  const color = item.color.toLowerCase();
  const match = TEXTURES.find((t) => t.color.toLowerCase() === color);
  return match ? match.name : null;
}
