import type { ReactNode } from 'react';
import { renderExpandedFurnitureIcon } from './icons/expandedFurnitureIcons';

const FALLBACK_COLOR = '#8B7355';

const parseHex = (hex: string): [number, number, number] => {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!match) return [139, 115, 85];
  const value = parseInt(match[1], 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
};

const shade = (hex: string, amount: number): string => {
  const [r, g, b] = parseHex(hex);
  const target = amount < 0 ? 0 : 255;
  const t = Math.min(1, Math.abs(amount));
  const mix = (channel: number) => Math.round(channel + (target - channel) * t);
  return `#${[mix(r), mix(g), mix(b)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
};

interface FurnitureIconProps {
  type?: string;
  color?: string;
  size?: number;
  className?: string;
}

function FurnitureIcon({ type, color, size = 44, className = '' }: FurnitureIconProps) {
  const base = color && /^#[0-9a-f]{6}$/i.test(color) ? color : FALLBACK_COLOR;
  const dark = shade(base, -0.3);
  const light = shade(base, 0.38);
  const ink = '#3a332b';
  const stroke = {
    stroke: ink,
    strokeOpacity: 0.45,
    strokeWidth: 1.2,
    strokeLinejoin: 'round' as const,
    strokeLinecap: 'round' as const,
  };
  const pillow = '#fbfaf7';

  let art: ReactNode;
  switch (type) {
    case 'sofa':
      art = (
        <>
          <rect x="7" y="13" width="34" height="15" rx="4" fill={dark} {...stroke} />
          <rect x="7" y="21" width="34" height="11" rx="3" fill={base} {...stroke} />
          <rect x="4" y="17" width="8" height="17" rx="3.5" fill={dark} {...stroke} />
          <rect x="36" y="17" width="8" height="17" rx="3.5" fill={dark} {...stroke} />
          <line x1="19" y1="22" x2="19" y2="31" {...stroke} />
          <line x1="29" y1="22" x2="29" y2="31" {...stroke} />
          <rect x="9" y="34" width="3" height="4" rx="1" fill={dark} />
          <rect x="36" y="34" width="3" height="4" rx="1" fill={dark} />
        </>
      );
      break;

    case 'armchair':
      art = (
        <>
          <rect x="12" y="9" width="24" height="20" rx="5" fill={dark} {...stroke} />
          <rect x="12" y="21" width="24" height="12" rx="3" fill={base} {...stroke} />
          <rect x="7" y="15" width="8" height="19" rx="3.5" fill={dark} {...stroke} />
          <rect x="33" y="15" width="8" height="19" rx="3.5" fill={dark} {...stroke} />
          <rect x="13" y="34" width="3" height="5" rx="1" fill={dark} />
          <rect x="32" y="34" width="3" height="5" rx="1" fill={dark} />
        </>
      );
      break;

    case 'chair':
      art = (
        <>
          <rect x="14" y="7" width="20" height="17" rx="3" fill={dark} {...stroke} />
          <rect x="11" y="21" width="26" height="6" rx="2" fill={base} {...stroke} />
          <rect x="13" y="27" width="3" height="13" rx="1" fill={dark} {...stroke} />
          <rect x="32" y="27" width="3" height="13" rx="1" fill={dark} {...stroke} />
          <line x1="16" y1="33" x2="32" y2="33" {...stroke} />
        </>
      );
      break;

    case 'stool':
      art = (
        <>
          <line x1="15" y1="26" x2="12" y2="39" stroke={dark} strokeWidth="3" strokeLinecap="round" />
          <line x1="33" y1="26" x2="36" y2="39" stroke={dark} strokeWidth="3" strokeLinecap="round" />
          <line x1="24" y1="28" x2="24" y2="39" stroke={dark} strokeWidth="3" strokeLinecap="round" />
          <path d="M11 16 V23 A13 5.5 0 0 0 37 23 V16" fill={base} {...stroke} />
          <ellipse cx="24" cy="16" rx="13" ry="5.5" fill={light} {...stroke} />
        </>
      );
      break;

    case 'sofa-corner':
      art = (
        <>
          <path d="M6 12 H42 V38 H24 V28 H6 Z" fill={dark} {...stroke} />
          <path d="M6 20 H34 V38 H24 V28 H6 Z" fill={base} {...stroke} />
          <rect x="4" y="16" width="7" height="15" rx="3" fill={dark} {...stroke} />
          <line x1="34" y1="20" x2="34" y2="38" {...stroke} />
          <line x1="24" y1="28" x2="24" y2="38" {...stroke} />
          <rect x="8" y="38" width="3" height="4" rx="1" fill={dark} />
          <rect x="37" y="38" width="3" height="4" rx="1" fill={dark} />
        </>
      );
      break;

    case 'bench':
      art = (
        <>
          <rect x="9" y="26" width="3" height="13" rx="1" fill={dark} {...stroke} />
          <rect x="36" y="26" width="3" height="13" rx="1" fill={dark} {...stroke} />
          <line x1="12" y1="34" x2="36" y2="34" {...stroke} />
          <rect x="5" y="17" width="38" height="9" rx="3" fill={base} {...stroke} />
          <line x1="10" y1="21.5" x2="38" y2="21.5" {...stroke} />
        </>
      );
      break;

    case 'pouf':
      art = (
        <>
          <path d="M10 18 V30 A14 6 0 0 0 38 30 V18" fill={base} {...stroke} />
          <ellipse cx="24" cy="18" rx="14" ry="6" fill={light} {...stroke} />
          <line x1="24" y1="12.5" x2="24" y2="23.5" {...stroke} />
          <line x1="17" y1="13.5" x2="17" y2="22.5" {...stroke} />
          <line x1="31" y1="13.5" x2="31" y2="22.5" {...stroke} />
        </>
      );
      break;

    case 'table':
      art = (
        <>
          <rect x="9" y="23" width="4" height="16" rx="1" fill={dark} {...stroke} />
          <rect x="35" y="23" width="4" height="16" rx="1" fill={dark} {...stroke} />
          <rect x="9" y="20" width="30" height="3" fill={dark} {...stroke} />
          <rect x="5" y="14" width="38" height="6" rx="2" fill={base} {...stroke} />
        </>
      );
      break;

    case 'coffee-table':
      art = (
        <>
          <rect x="10" y="26" width="3" height="12" rx="1" fill={dark} {...stroke} />
          <rect x="35" y="26" width="3" height="12" rx="1" fill={dark} {...stroke} />
          <rect x="10" y="32" width="28" height="3" rx="1" fill={dark} {...stroke} />
          <rect x="6" y="21" width="36" height="5" rx="2" fill={base} {...stroke} />
        </>
      );
      break;

    case 'desk':
      art = (
        <>
          <rect x="8" y="20" width="4" height="18" rx="1" fill={dark} {...stroke} />
          <rect x="25" y="20" width="18" height="14" rx="1.5" fill={dark} {...stroke} />
          <line x1="25" y1="27" x2="43" y2="27" {...stroke} />
          <circle cx="34" cy="23.5" r="1.2" fill={light} />
          <circle cx="34" cy="30.5" r="1.2" fill={light} />
          <rect x="5" y="15" width="38" height="5" rx="2" fill={base} {...stroke} />
        </>
      );
      break;

    case 'nightstand':
      art = (
        <>
          <rect x="14" y="36" width="3" height="4" rx="1" fill={dark} />
          <rect x="31" y="36" width="3" height="4" rx="1" fill={dark} />
          <rect x="12" y="16" width="24" height="20" rx="2" fill={base} {...stroke} />
          <line x1="12" y1="26" x2="36" y2="26" {...stroke} />
          <circle cx="24" cy="21" r="1.4" fill={dark} />
          <circle cx="24" cy="31" r="1.4" fill={dark} />
          <rect x="10" y="12" width="28" height="4" rx="1.5" fill={dark} {...stroke} />
        </>
      );
      break;

    case 'round-table':
      art = (
        <>
          <ellipse cx="24" cy="36" rx="10" ry="3" fill={dark} {...stroke} />
          <rect x="22" y="21" width="4" height="14" fill={dark} {...stroke} />
          <ellipse cx="24" cy="16" rx="17" ry="6" fill={base} {...stroke} />
        </>
      );
      break;

    case 'console-table':
      art = (
        <>
          <rect x="7" y="19" width="3" height="21" rx="1" fill={dark} {...stroke} />
          <rect x="38" y="19" width="3" height="21" rx="1" fill={dark} {...stroke} />
          <rect x="7" y="31" width="34" height="3" rx="1" fill={dark} {...stroke} />
          <rect x="14" y="19" width="20" height="6" rx="1" fill={dark} {...stroke} />
          <circle cx="24" cy="22" r="1.2" fill={light} />
          <rect x="4" y="15" width="40" height="4" rx="2" fill={base} {...stroke} />
        </>
      );
      break;

    case 'side-table':
      art = (
        <>
          <ellipse cx="24" cy="36" rx="8" ry="2.5" fill={dark} {...stroke} />
          <rect x="22" y="22" width="4" height="12" fill={dark} {...stroke} />
          <ellipse cx="24" cy="18" rx="13" ry="5" fill={base} {...stroke} />
        </>
      );
      break;

    case 'bookshelf':
      art = (
        <>
          <rect x="10" y="6" width="28" height="36" rx="2" fill={dark} {...stroke} />
          <rect x="13" y="9" width="22" height="8" fill={light} {...stroke} />
          <rect x="13" y="20" width="22" height="8" fill={light} {...stroke} />
          <rect x="13" y="31" width="22" height="8" fill={light} {...stroke} />
          <rect x="15" y="10.5" width="3" height="6.5" fill={base} />
          <rect x="19" y="11.5" width="2.5" height="5.5" fill={dark} />
          <rect x="22.5" y="10" width="3" height="7" fill={base} />
          <rect x="27" y="11" width="2.5" height="6" fill={dark} />
          <rect x="15" y="21.5" width="3" height="6.5" fill={dark} />
          <rect x="19" y="22" width="3" height="6" fill={base} />
          <rect x="23" y="21" width="2.5" height="7" fill={base} />
          <rect x="28" y="22.5" width="4" height="5.5" fill={dark} />
          <rect x="15" y="32.5" width="4" height="6.5" fill={base} />
          <rect x="20" y="33" width="2.5" height="6" fill={dark} />
          <rect x="23.5" y="32" width="3" height="7" fill={base} />
        </>
      );
      break;

    case 'wardrobe':
      art = (
        <>
          <rect x="13" y="40" width="3" height="3" rx="1" fill={dark} />
          <rect x="32" y="40" width="3" height="3" rx="1" fill={dark} />
          <rect x="11" y="9" width="26" height="32" rx="2" fill={base} {...stroke} />
          <line x1="24" y1="9" x2="24" y2="41" {...stroke} />
          <line x1="21" y1="21" x2="21" y2="27" stroke={dark} strokeWidth="2" strokeLinecap="round" />
          <line x1="27" y1="21" x2="27" y2="27" stroke={dark} strokeWidth="2" strokeLinecap="round" />
          <rect x="9" y="5" width="30" height="4" rx="1.5" fill={dark} {...stroke} />
        </>
      );
      break;

    case 'cabinet':
      art = (
        <>
          <rect x="10" y="36" width="3" height="5" rx="1" fill={dark} />
          <rect x="35" y="36" width="3" height="5" rx="1" fill={dark} />
          <rect x="8" y="18" width="32" height="18" rx="2" fill={base} {...stroke} />
          <line x1="24" y1="18" x2="24" y2="36" {...stroke} />
          <circle cx="21" cy="27" r="1.4" fill={dark} />
          <circle cx="27" cy="27" r="1.4" fill={dark} />
          <rect x="6" y="14" width="36" height="4" rx="1.5" fill={dark} {...stroke} />
        </>
      );
      break;

    case 'tv-stand':
      art = (
        <>
          <rect x="9" y="39" width="3" height="4" rx="1" fill={dark} />
          <rect x="36" y="39" width="3" height="4" rx="1" fill={dark} />
          <rect x="6" y="29" width="36" height="10" rx="2" fill={base} {...stroke} />
          <line x1="18" y1="29" x2="18" y2="39" {...stroke} />
          <line x1="30" y1="29" x2="30" y2="39" {...stroke} />
          <rect x="17" y="26" width="14" height="2" rx="1" fill="#2f2a24" />
          <rect x="22" y="23" width="4" height="3" fill="#2f2a24" />
          <rect x="10" y="6" width="28" height="17" rx="2" fill="#2f2a24" />
          <rect x="12.5" y="8.5" width="23" height="12" rx="1" fill="#9fb6c9" />
        </>
      );
      break;

    case 'dresser':
      art = (
        <>
          <rect x="11" y="38" width="3" height="4" rx="1" fill={dark} />
          <rect x="34" y="38" width="3" height="4" rx="1" fill={dark} />
          <rect x="9" y="14" width="30" height="24" rx="2" fill={base} {...stroke} />
          <line x1="9" y1="22" x2="39" y2="22" {...stroke} />
          <line x1="9" y1="30" x2="39" y2="30" {...stroke} />
          <circle cx="18" cy="18" r="1.3" fill={dark} />
          <circle cx="30" cy="18" r="1.3" fill={dark} />
          <circle cx="18" cy="26" r="1.3" fill={dark} />
          <circle cx="30" cy="26" r="1.3" fill={dark} />
          <circle cx="18" cy="34" r="1.3" fill={dark} />
          <circle cx="30" cy="34" r="1.3" fill={dark} />
          <rect x="7" y="10" width="34" height="4" rx="1.5" fill={dark} {...stroke} />
        </>
      );
      break;

    case 'sideboard':
      art = (
        <>
          <line x1="9" y1="37" x2="7" y2="42" stroke={dark} strokeWidth="2.5" strokeLinecap="round" />
          <line x1="39" y1="37" x2="41" y2="42" stroke={dark} strokeWidth="2.5" strokeLinecap="round" />
          <rect x="5" y="19" width="38" height="18" rx="2" fill={base} {...stroke} />
          <line x1="17.7" y1="19" x2="17.7" y2="37" {...stroke} />
          <line x1="30.3" y1="19" x2="30.3" y2="37" {...stroke} />
          <circle cx="15" cy="28" r="1.3" fill={dark} />
          <circle cx="20.5" cy="28" r="1.3" fill={dark} />
          <circle cx="27.5" cy="28" r="1.3" fill={dark} />
          <circle cx="33" cy="28" r="1.3" fill={dark} />
          <rect x="3" y="15" width="42" height="4" rx="1.5" fill={dark} {...stroke} />
        </>
      );
      break;

    case 'bed-single':
      art = (
        <>
          <rect x="13" y="9" width="22" height="31" rx="3" fill={light} {...stroke} />
          <rect x="13" y="21" width="22" height="19" rx="3" fill={base} {...stroke} />
          <rect x="17" y="11" width="14" height="7" rx="2" fill={pillow} {...stroke} />
          <rect x="13" y="5" width="22" height="5" rx="2" fill={dark} {...stroke} />
        </>
      );
      break;

    case 'bed-double':
      art = (
        <>
          <rect x="8" y="9" width="32" height="31" rx="3" fill={light} {...stroke} />
          <rect x="8" y="21" width="32" height="19" rx="3" fill={base} {...stroke} />
          <rect x="11" y="11" width="12" height="7" rx="2" fill={pillow} {...stroke} />
          <rect x="25" y="11" width="12" height="7" rx="2" fill={pillow} {...stroke} />
          <rect x="8" y="5" width="32" height="5" rx="2" fill={dark} {...stroke} />
        </>
      );
      break;

    case 'bed-king':
      art = (
        <>
          <rect x="5" y="9" width="38" height="32" rx="3" fill={light} {...stroke} />
          <rect x="5" y="21" width="38" height="20" rx="3" fill={base} {...stroke} />
          <rect x="8.5" y="11" width="14" height="7" rx="2" fill={pillow} {...stroke} />
          <rect x="25.5" y="11" width="14" height="7" rx="2" fill={pillow} {...stroke} />
          <rect x="5" y="5" width="38" height="5" rx="2" fill={dark} {...stroke} />
        </>
      );
      break;

    case 'bunk-bed':
      art = (
        <>
          <rect x="7" y="6" width="3" height="36" rx="1" fill={dark} {...stroke} />
          <rect x="38" y="6" width="3" height="36" rx="1" fill={dark} {...stroke} />
          <rect x="10" y="10" width="21" height="3" fill={dark} {...stroke} />
          <rect x="10" y="13" width="21" height="6" rx="1.5" fill={base} {...stroke} />
          <rect x="12" y="10.5" width="9" height="4" rx="1.5" fill={pillow} {...stroke} />
          <rect x="10" y="27" width="21" height="3" fill={dark} {...stroke} />
          <rect x="10" y="30" width="21" height="6" rx="1.5" fill={base} {...stroke} />
          <rect x="12" y="27.5" width="9" height="4" rx="1.5" fill={pillow} {...stroke} />
          <line x1="32" y1="13" x2="32" y2="42" stroke={dark} strokeWidth="1.6" />
          <line x1="36" y1="13" x2="36" y2="42" stroke={dark} strokeWidth="1.6" />
          <line x1="32" y1="19" x2="36" y2="19" stroke={dark} strokeWidth="1.6" />
          <line x1="32" y1="24" x2="36" y2="24" stroke={dark} strokeWidth="1.6" />
          <line x1="32" y1="29" x2="36" y2="29" stroke={dark} strokeWidth="1.6" />
          <line x1="32" y1="34" x2="36" y2="34" stroke={dark} strokeWidth="1.6" />
          <line x1="32" y1="39" x2="36" y2="39" stroke={dark} strokeWidth="1.6" />
        </>
      );
      break;

    case 'rug':
      art = (
        <>
          {[16, 20, 24, 28, 32].map((y) => (
            <g key={y}>
              <line x1="4" y1={y} x2="7" y2={y} stroke={dark} strokeWidth="1.4" strokeLinecap="round" />
              <line x1="41" y1={y} x2="44" y2={y} stroke={dark} strokeWidth="1.4" strokeLinecap="round" />
            </g>
          ))}
          <rect x="7" y="13" width="34" height="22" rx="3" fill={base} {...stroke} />
          <rect x="11" y="17" width="26" height="14" rx="2" fill="none" stroke={light} strokeWidth="2" />
          <path d="M24 19 L29 24 L24 29 L19 24 Z" fill={light} />
        </>
      );
      break;

    case 'floor-lamp':
      art = (
        <>
          <ellipse cx="24" cy="38" rx="9" ry="2.5" fill={dark} {...stroke} />
          <line x1="24" y1="22" x2="24" y2="37" stroke={dark} strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="24" cy="25" r="2.6" fill="#ffe08a" />
          <path d="M16 8 H32 L36 22 H12 Z" fill={base} {...stroke} />
        </>
      );
      break;

    case 'plant':
      art = (
        <>
          <path d="M24 27 C22 19 15 16 10 10 C18 10 24 16 24 24 Z" fill="#5c9a5c" {...stroke} />
          <path d="M24 27 C26 19 33 16 38 10 C30 10 24 16 24 24 Z" fill="#4f8a4f" {...stroke} />
          <path d="M24 27 C22 19 23 11 24 5 C27 12 27 20 24 27 Z" fill="#6aad6a" {...stroke} />
          <path d="M16 30 H32 L29.5 41 H18.5 Z" fill={base} {...stroke} />
          <rect x="14" y="26" width="20" height="4" rx="1.5" fill={dark} {...stroke} />
        </>
      );
      break;

    case 'door':
      art = (
        <>
          <rect x="11" y="7" width="26" height="35" rx="1.5" fill={dark} {...stroke} />
          <rect x="14" y="10" width="20" height="32" fill={base} {...stroke} />
          <rect x="17" y="13" width="14" height="12" rx="1" fill={light} fillOpacity="0.4" {...stroke} />
          <rect x="17" y="28" width="14" height="10" rx="1" fill={light} fillOpacity="0.4" {...stroke} />
          <circle cx="31" cy="26" r="1.6" fill="#3a332b" />
        </>
      );
      break;

    case 'double-door':
      art = (
        <>
          <rect x="7" y="8" width="34" height="34" rx="1.5" fill={dark} {...stroke} />
          <rect x="10" y="11" width="13.5" height="31" fill={base} {...stroke} />
          <rect x="24.5" y="11" width="13.5" height="31" fill={base} {...stroke} />
          <circle cx="21" cy="26" r="1.3" fill="#3a332b" />
          <circle cx="27" cy="26" r="1.3" fill="#3a332b" />
        </>
      );
      break;

    case 'sliding-door':
      art = (
        <>
          <rect x="6" y="10" width="36" height="30" rx="1.5" fill="#2c3138" {...stroke} />
          <rect x="9" y="13" width="15" height="24" fill="#cde4f5" {...stroke} />
          <rect x="22" y="13" width="16" height="24" fill="#dcecf8" fillOpacity="0.9" {...stroke} />
          <line x1="12" y1="20" x2="18" y2="14" stroke="#ffffff" strokeWidth="1.3" />
          <line x1="25" y1="22" x2="31" y2="16" stroke="#ffffff" strokeWidth="1.3" />
          <rect x="23.5" y="22" width="1.6" height="6" rx="0.8" fill="#2c3138" />
        </>
      );
      break;

    case 'opening':
      art = (
        <>
          <path d="M9 41 V22 A15 15 0 0 1 39 22 V41 Z" fill={dark} {...stroke} />
          <path d="M13 41 V22 A11 11 0 0 1 35 22 V41 Z" fill="#f4f1ec" {...stroke} />
        </>
      );
      break;

    case 'window':
      art = (
        <>
          <rect x="8" y="11" width="32" height="26" rx="1.5" fill="#eef1f4" stroke="#475569" strokeWidth="1.6" />
          <rect x="11" y="14" width="12" height="20" fill="#cde4f5" stroke="#64748b" strokeWidth="1" />
          <rect x="25" y="14" width="12" height="20" fill="#cde4f5" stroke="#64748b" strokeWidth="1" />
          <line x1="13" y1="20" x2="18" y2="15" stroke="#ffffff" strokeWidth="1.3" />
          <line x1="27" y1="20" x2="32" y2="15" stroke="#ffffff" strokeWidth="1.3" />
          <rect x="6" y="37" width="36" height="3.5" rx="1" fill="#cbd5e1" stroke="#64748b" strokeWidth="0.9" />
        </>
      );
      break;

    case 'window-wide':
      art = (
        <>
          <rect x="5" y="12" width="38" height="24" rx="1.5" fill="#2b3036" {...stroke} />
          <rect x="8" y="15" width="9.5" height="18" fill="#cde4f5" />
          <rect x="19.2" y="15" width="9.5" height="18" fill="#cde4f5" />
          <rect x="30.5" y="15" width="9.5" height="18" fill="#cde4f5" />
          <line x1="9.5" y1="21" x2="14" y2="16.5" stroke="#ffffff" strokeWidth="1.2" />
          <line x1="21" y1="21" x2="25.5" y2="16.5" stroke="#ffffff" strokeWidth="1.2" />
          <rect x="4" y="36" width="40" height="3.5" rx="1" fill="#475569" />
        </>
      );
      break;

    case 'partition':
      art = (
        <>
          <rect x="6" y="12" width="36" height="24" rx="1.5" fill={base} {...stroke} />
          <rect x="6" y="32" width="36" height="4" fill={dark} {...stroke} />
          <line x1="6" y1="12" x2="42" y2="12" stroke={dark} strokeWidth="2" />
        </>
      );
      break;

    case 'half-wall':
      art = (
        <>
          <rect x="6" y="22" width="36" height="16" rx="1.5" fill={base} {...stroke} />
          <rect x="5" y="20" width="38" height="4" rx="1" fill={dark} {...stroke} />
          <rect x="6" y="34" width="36" height="4" fill={dark} {...stroke} />
        </>
      );
      break;

    case 'glass-partition':
      art = (
        <>
          <rect x="6" y="9" width="36" height="30" rx="1" fill="#cde4f5" stroke="#2b3036" strokeWidth="2" />
          <line x1="18" y1="9" x2="18" y2="39" stroke="#2b3036" strokeWidth="1.8" />
          <line x1="30" y1="9" x2="30" y2="39" stroke="#2b3036" strokeWidth="1.8" />
          <line x1="6" y1="24" x2="42" y2="24" stroke="#2b3036" strokeWidth="1.8" />
        </>
      );
      break;

    case 'slat-partition':
      art = (
        <>
          {[9, 15, 21, 27, 33, 39].map((x) => (
            <rect key={x} x={x - 1.5} y="8" width="3" height="32" rx="0.8" fill={base} {...stroke} />
          ))}
          <rect x="6" y="7" width="36" height="3" rx="1" fill={dark} />
          <rect x="6" y="38" width="36" height="3" rx="1" fill={dark} />
        </>
      );
      break;

    case 'cylinder':
      art = (
        <>
          <path d="M12 14 V34 A12 5 0 0 0 36 34 V14" fill={base} {...stroke} />
          <ellipse cx="24" cy="14" rx="12" ry="5" fill={light} {...stroke} />
        </>
      );
      break;

    case 'sphere':
      art = (
        <>
          <circle cx="24" cy="24" r="15" fill={base} {...stroke} />
          <ellipse cx="19" cy="18" rx="5" ry="3" fill={light} opacity="0.8" transform="rotate(-25 19 18)" />
        </>
      );
      break;

    case 'cone':
      art = (
        <path d="M24 8 L38 34 A14 5 0 0 1 10 34 Z" fill={base} {...stroke} />
      );
      break;

    case 'torus':
      art = (
        <>
          <ellipse cx="24" cy="24" rx="16" ry="11" fill={base} {...stroke} />
          <ellipse cx="24" cy="24" rx="7" ry="4.5" fill="#f4f1ec" {...stroke} />
        </>
      );
      break;

    case 'plane':
      art = (
        <path d="M6 30 L18 16 H42 L30 30 Z" fill={base} {...stroke} />
      );
      break;

    case 'custom-model':
      art = (
        <>
          <path d="M24 7 L39 14.5 V29.5 L24 37 L9 29.5 V14.5 Z" fill={light} {...stroke} />
          <path d="M9 14.5 L24 22 L39 14.5 V29.5 L24 37 L9 29.5 Z" fill={base} fillOpacity="0.88" {...stroke} />
          <path d="M9 14.5 L24 22 L39 14.5 M24 22 V37" fill="none" {...stroke} />
          <rect x="13.5" y="34" width="21" height="10" rx="3" fill="#1e293b" />
          <text
            x="24"
            y="40.8"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="6.5"
            fontWeight="700"
            fontFamily="system-ui, sans-serif"
          >
            3D
          </text>
        </>
      );
      break;

    case 'custom-build':
      art = (
        <>
          <rect x="9" y="8" width="30" height="31" rx="2" fill={light} {...stroke} />
          <line x1="9" y1="19" x2="39" y2="19" {...stroke} />
          <line x1="9" y1="29" x2="39" y2="29" {...stroke} />
          <circle cx="13" cy="11.5" r="1.4" fill="#334155" />
          <circle cx="35" cy="11.5" r="1.4" fill="#334155" />
          <circle cx="13" cy="22.5" r="1.4" fill="#334155" />
          <circle cx="35" cy="22.5" r="1.4" fill="#334155" />
          <rect x="12" y="35" width="24" height="9.5" rx="3" fill="#2563eb" />
          <text
            x="24"
            y="41.5"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="6"
            fontWeight="700"
            fontFamily="system-ui, sans-serif"
          >
            DIY
          </text>
        </>
      );
      break;

    case 'cube':
    default: {
      const expandedArt = renderExpandedFurnitureIcon(type, { base, dark, light, stroke, pillow });
      if (expandedArt) {
        art = expandedArt;
      } else {
        art = (
          <>
            <path d="M24 8 L40 16 V32 L24 40 L8 32 V16 Z" fill={base} {...stroke} />
            <path d="M8 16 L24 24 L40 16 M24 24 V40" fill="none" {...stroke} />
          </>
        );
      }
      break;
    }
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      className={`furniture-icon ${className}`.trim()}
      aria-hidden="true"
      focusable="false"
    >
      <rect x="1" y="1" width="46" height="46" rx="10" fill="#f4f1ec" />
      {art}
    </svg>
  );
}

export default FurnitureIcon;
