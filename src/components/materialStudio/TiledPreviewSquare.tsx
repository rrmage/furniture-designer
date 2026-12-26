import { useMemo } from 'react';
import type { TextureWrapMode } from '../../types/domain';

interface TiledPreviewSquareProps {
  imageUrl: string;
  tintColor: string | null;
  repeat: number;
  rotationDeg: number;
  wrapMode: TextureWrapMode;
  roughness: number;
  bumpScale: number;
  label: string;
}

export function TiledPreviewSquare({
  imageUrl,
  tintColor,
  repeat,
  rotationDeg,
  wrapMode,
  roughness,
  bumpScale,
  label,
}: TiledPreviewSquareProps) {
  const tileCount = Math.max(1, Math.min(4, Math.round(repeat)));
  const cells = useMemo(() => {
    const arr: Array<{ key: string; flipX: boolean; flipY: boolean }> = [];
    for (let r = 0; r < tileCount; r += 1) {
      for (let c = 0; c < tileCount; c += 1) {
        arr.push({
          key: `${r}-${c}`,
          flipX: wrapMode === 'mirror' && c % 2 === 1,
          flipY: wrapMode === 'mirror' && r % 2 === 1,
        });
      }
    }
    return arr;
  }, [tileCount, wrapMode]);

  const sheenOpacity = Math.max(0, (1 - roughness) * 0.38);

  return (
    <div className="relative aspect-square w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
      <div
        className="absolute -inset-6 grid"
        style={{
          gridTemplateColumns: `repeat(${tileCount}, 1fr)`,
          gridTemplateRows: `repeat(${tileCount}, 1fr)`,
          transform: `rotate(${rotationDeg}deg) scale(1.18)`,
          transformOrigin: 'center',
        }}
      >
        {cells.map((cell) => (
          <div
            key={cell.key}
            className="h-full w-full bg-cover bg-center"
            style={{
              backgroundImage: imageUrl ? `url("${imageUrl}")` : undefined,
              backgroundColor: tintColor || '#e2e8f0',
              transform: `${cell.flipX ? 'scaleX(-1)' : ''} ${cell.flipY ? 'scaleY(-1)' : ''}`.trim() || undefined,
              filter: bumpScale > 0.2 ? `contrast(${(1 + Math.min(0.24, bumpScale * 0.08)).toFixed(2)})` : undefined,
            }}
          />
        ))}
      </div>

      {tintColor && imageUrl && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{ backgroundColor: tintColor, mixBlendMode: 'multiply', opacity: 0.72 }}
        />
      )}

      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(circle at 28% 22%, rgba(255,255,255,${sheenOpacity.toFixed(3)}) 0%, rgba(255,255,255,0) 60%)`,
        }}
      />

      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-slate-950/65 to-transparent px-2.5 pb-2 pt-5">
        <span className="truncate text-[11px] font-semibold text-white">{label}</span>
        <span className="shrink-0 rounded bg-black/45 px-1.5 py-0.5 font-mono text-[10px] text-white/95">
          {repeat.toFixed(1)}× · {rotationDeg}°
        </span>
      </div>
    </div>
  );
}
