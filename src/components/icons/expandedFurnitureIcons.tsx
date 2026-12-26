import type { ReactNode } from 'react';

export interface IconStyleTokens {
  base: string;
  dark: string;
  light: string;
  stroke: {
    stroke: string;
    strokeOpacity: number;
    strokeWidth: number;
    strokeLinejoin: 'round';
    strokeLinecap: 'round';
  };
  pillow: string;
}

export function renderExpandedFurnitureIcon(type: string | undefined, tokens: IconStyleTokens): ReactNode {
  const { base, dark, light, stroke, pillow } = tokens;

  switch (type) {
    // --- Expanded Seating ---
    case 'sofa-loveseat':
      return (
        <>
          <rect x="9" y="13" width="30" height="15" rx="4" fill={dark} {...stroke} />
          <rect x="9" y="21" width="30" height="11" rx="3" fill={base} {...stroke} />
          <rect x="6" y="17" width="7" height="17" rx="3" fill={dark} {...stroke} />
          <rect x="35" y="17" width="7" height="17" rx="3" fill={dark} {...stroke} />
          <line x1="24" y1="22" x2="24" y2="31" {...stroke} />
          <rect x="11" y="34" width="3" height="4" rx="1" fill={dark} />
          <rect x="34" y="34" width="3" height="4" rx="1" fill={dark} />
        </>
      );

    case 'chaise-lounge':
      return (
        <>
          <rect x="10" y="34" width="3" height="5" rx="1" fill={dark} />
          <rect x="36" y="34" width="3" height="5" rx="1" fill={dark} />
          <path d="M8 15 C12 15 16 24 22 25 H41 V33 H8 Z" fill={base} {...stroke} />
          <circle cx="15" cy="19" r="3.5" fill={pillow} {...stroke} />
        </>
      );

    case 'lounge-chair':
      return (
        <>
          <line x1="15" y1="28" x2="11" y2="39" stroke={dark} strokeWidth="2.5" strokeLinecap="round" />
          <line x1="33" y1="28" x2="37" y2="39" stroke={dark} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M12 12 L17 25 H36 L34 31 H13 L8 14 Z" fill={base} {...stroke} />
          <rect x="10" y="21" width="26" height="4" rx="1.5" fill={dark} {...stroke} />
        </>
      );

    case 'office-chair':
      return (
        <>
          <line x1="24" y1="30" x2="24" y2="38" stroke="#64748b" strokeWidth="2.6" />
          <line x1="13" y1="39" x2="35" y2="39" stroke="#334155" strokeWidth="2.5" strokeLinecap="round" />
          <rect x="14" y="8" width="20" height="16" rx="4" fill={dark} {...stroke} />
          <rect x="12" y="24" width="24" height="6" rx="2.5" fill={base} {...stroke} />
          <rect x="10" y="20" width="4" height="8" rx="1.5" fill="#334155" />
          <rect x="34" y="20" width="4" height="8" rx="1.5" fill="#334155" />
        </>
      );

    case 'bar-stool':
      return (
        <>
          <line x1="17" y1="20" x2="14" y2="41" stroke={dark} strokeWidth="2.2" strokeLinecap="round" />
          <line x1="31" y1="20" x2="34" y2="41" stroke={dark} strokeWidth="2.2" strokeLinecap="round" />
          <line x1="15.5" y1="31" x2="32.5" y2="31" stroke="#64748b" strokeWidth="1.8" />
          <rect x="16" y="10" width="16" height="7" rx="2" fill={dark} {...stroke} />
          <ellipse cx="24" cy="19" rx="10" ry="4" fill={base} {...stroke} />
        </>
      );

    case 'ottoman':
      return (
        <>
          <rect x="9" y="31" width="3" height="7" rx="1" fill={dark} />
          <rect x="36" y="31" width="3" height="7" rx="1" fill={dark} />
          <rect x="7" y="18" width="34" height="13" rx="4" fill={base} {...stroke} />
          <line x1="16" y1="18" x2="16" y2="31" {...stroke} />
          <line x1="32" y1="18" x2="32" y2="31" {...stroke} />
        </>
      );

    // --- Expanded Tables ---
    case 'oval-table':
      return (
        <>
          <rect x="15" y="22" width="4" height="16" rx="1.5" fill={dark} {...stroke} />
          <rect x="29" y="22" width="4" height="16" rx="1.5" fill={dark} {...stroke} />
          <ellipse cx="24" cy="17" rx="19" ry="7" fill={base} {...stroke} />
        </>
      );

    case 'nesting-tables':
      return (
        <>
          <rect x="17" y="19" width="2" height="17" fill="#334155" />
          <rect x="32" y="26" width="2" height="12" fill="#334155" />
          <ellipse cx="18" cy="17" rx="12" ry="4.5" fill={base} {...stroke} />
          <ellipse cx="32" cy="24" rx="10" ry="4" fill={light} {...stroke} />
        </>
      );

    case 'corner-desk':
      return (
        <>
          <rect x="8" y="21" width="3" height="18" fill="#334155" />
          <rect x="28" y="21" width="12" height="16" rx="1.5" fill={dark} {...stroke} />
          <path d="M6 14 H42 V36 H27 V22 H6 Z" fill={base} {...stroke} />
        </>
      );

    case 'bar-table':
      return (
        <>
          <rect x="12" y="16" width="3" height="24" fill="#334155" />
          <rect x="33" y="16" width="3" height="24" fill="#334155" />
          <line x1="12" y1="30" x2="36" y2="30" stroke="#94a3b8" strokeWidth="2" />
          <rect x="6" y="12" width="36" height="5" rx="2" fill={base} {...stroke} />
        </>
      );

    case 'vanity-table':
      return (
        <>
          <circle cx="24" cy="15" r="9" fill="#dbeafe" stroke={dark} strokeWidth="2" />
          <rect x="10" y="24" width="28" height="6" rx="1.5" fill={base} {...stroke} />
          <rect x="12" y="30" width="3" height="11" fill={dark} />
          <rect x="33" y="30" width="3" height="11" fill={dark} />
        </>
      );

    // --- Expanded Storage ---
    case 'shelving-unit':
      return (
        <>
          <rect x="9" y="9" width="30" height="30" rx="1.5" fill={light} {...stroke} />
          <line x1="19" y1="9" x2="19" y2="39" {...stroke} />
          <line x1="29" y1="9" x2="29" y2="39" {...stroke} />
          <line x1="9" y1="19" x2="39" y2="19" {...stroke} />
          <line x1="9" y1="29" x2="39" y2="29" {...stroke} />
        </>
      );

    case 'sliding-wardrobe':
      return (
        <>
          <rect x="7" y="7" width="34" height="34" rx="2" fill={base} {...stroke} />
          <line x1="24" y1="7" x2="24" y2="41" {...stroke} />
          <rect x="11" y="10" width="9" height="28" rx="1" fill="#dbeafe" {...stroke} />
          <line x1="26" y1="19" x2="26" y2="29" stroke={dark} strokeWidth="1.8" />
        </>
      );

    case 'display-cabinet':
      return (
        <>
          <rect x="13" y="7" width="22" height="34" rx="2" fill={dark} {...stroke} />
          <rect x="16" y="10" width="16" height="26" fill="#dbeafe" fillOpacity="0.7" {...stroke} />
          <line x1="16" y1="19" x2="32" y2="19" {...stroke} />
          <line x1="16" y1="28" x2="32" y2="28" {...stroke} />
        </>
      );

    case 'shoe-rack':
      return (
        <>
          <rect x="11" y="10" width="26" height="31" rx="2" fill={base} {...stroke} />
          <line x1="11" y1="20" x2="37" y2="20" {...stroke} />
          <line x1="11" y1="30" x2="37" y2="30" {...stroke} />
          <rect x="19" y="13" width="10" height="2" rx="1" fill={dark} />
          <rect x="19" y="23" width="10" height="2" rx="1" fill={dark} />
          <rect x="19" y="33" width="10" height="2" rx="1" fill={dark} />
        </>
      );

    case 'coat-rack':
      return (
        <>
          <ellipse cx="24" cy="40" rx="8" ry="2.2" fill={dark} {...stroke} />
          <line x1="24" y1="8" x2="24" y2="40" stroke={dark} strokeWidth="2.6" strokeLinecap="round" />
          <line x1="24" y1="14" x2="15" y2="9" stroke={dark} strokeWidth="2.2" strokeLinecap="round" />
          <line x1="24" y1="14" x2="33" y2="9" stroke={dark} strokeWidth="2.2" strokeLinecap="round" />
          <line x1="24" y1="20" x2="16" y2="16" stroke={dark} strokeWidth="2" strokeLinecap="round" />
        </>
      );

    // --- Expanded Beds ---
    case 'canopy-bed':
      return (
        <>
          <rect x="9" y="6" width="30" height="35" fill="none" stroke={dark} strokeWidth="2.2" />
          <rect x="11" y="20" width="26" height="19" rx="2" fill={light} {...stroke} />
          <rect x="11" y="29" width="26" height="10" rx="2" fill={base} {...stroke} />
          <rect x="14" y="22" width="9" height="5" rx="1.5" fill={pillow} {...stroke} />
          <rect x="25" y="22" width="9" height="5" rx="1.5" fill={pillow} {...stroke} />
        </>
      );

    case 'daybed':
      return (
        <>
          <rect x="8" y="13" width="32" height="23" rx="3" fill={light} {...stroke} />
          <rect x="8" y="23" width="32" height="13" rx="2" fill={base} {...stroke} />
          <rect x="12" y="16" width="10" height="6" rx="2" fill={pillow} {...stroke} />
          <rect x="26" y="16" width="10" height="6" rx="2" fill={pillow} {...stroke} />
        </>
      );

    case 'sofa-bed':
      return (
        <>
          <rect x="8" y="9" width="32" height="12" rx="3" fill={dark} {...stroke} />
          <rect x="10" y="19" width="28" height="21" rx="2.5" fill={base} {...stroke} />
          <rect x="13" y="21" width="10" height="6" rx="1.5" fill={pillow} {...stroke} />
          <rect x="25" y="21" width="10" height="6" rx="1.5" fill={pillow} {...stroke} />
        </>
      );

    case 'crib':
      return (
        <>
          <rect x="10" y="12" width="28" height="26" rx="2" fill={light} {...stroke} />
          {[15, 20, 24, 28, 33].map((x) => (
            <line key={x} x1={x} y1="13" x2={x} y2="33" stroke={dark} strokeWidth="1.5" />
          ))}
          <rect x="10" y="31" width="28" height="6" rx="1.5" fill={base} {...stroke} />
        </>
      );

    // --- Kitchen ---
    case 'kitchen-counter':
      return (
        <>
          <rect x="7" y="12" width="34" height="4" rx="1" fill="#e2e8f0" {...stroke} />
          <rect x="8" y="16" width="32" height="23" rx="1.5" fill={base} {...stroke} />
          <line x1="24" y1="16" x2="24" y2="39" {...stroke} />
          <line x1="20" y1="21" x2="20" y2="27" stroke="#64748b" strokeWidth="1.5" />
          <line x1="28" y1="21" x2="28" y2="27" stroke="#64748b" strokeWidth="1.5" />
        </>
      );

    case 'kitchen-sink':
      return (
        <>
          <path d="M24 14 C24 8 30 8 30 14" fill="none" stroke="#64748b" strokeWidth="2.2" strokeLinecap="round" />
          <rect x="8" y="15" width="32" height="24" rx="2" fill={base} {...stroke} />
          <rect x="13" y="19" width="22" height="14" rx="2.5" fill="#94a3b8" {...stroke} />
        </>
      );

    case 'stove':
      return (
        <>
          <rect x="10" y="12" width="28" height="28" rx="2" fill={base} {...stroke} />
          <rect x="10" y="11" width="28" height="4" fill="#334155" />
          <circle cx="17" cy="18" r="2.2" fill="#334155" />
          <circle cx="31" cy="18" r="2.2" fill="#334155" />
          <rect x="14" y="23" width="20" height="13" rx="1.5" fill="#1e293b" />
        </>
      );

    case 'fridge':
      return (
        <>
          <rect x="12" y="6" width="24" height="36" rx="2.5" fill={base} {...stroke} />
          <line x1="12" y1="28" x2="36" y2="28" {...stroke} />
          <line x1="24" y1="6" x2="24" y2="28" {...stroke} />
          <line x1="21" y1="12" x2="21" y2="22" stroke="#475569" strokeWidth="1.6" />
          <line x1="27" y1="12" x2="27" y2="22" stroke="#475569" strokeWidth="1.6" />
        </>
      );

    case 'dishwasher':
      return (
        <>
          <rect x="10" y="10" width="28" height="30" rx="2" fill={base} {...stroke} />
          <rect x="10" y="10" width="28" height="6" fill="#334155" />
          <rect x="17" y="18" width="14" height="2.2" rx="1" fill="#64748b" />
        </>
      );

    case 'kitchen-island':
      return (
        <>
          <rect x="5" y="15" width="38" height="5" rx="1.5" fill="#f8fafc" {...stroke} />
          <rect x="8" y="20" width="32" height="19" rx="1.5" fill={base} {...stroke} />
          <line x1="19" y1="20" x2="19" y2="39" {...stroke} />
          <line x1="29" y1="20" x2="29" y2="39" {...stroke} />
        </>
      );

    case 'coffee-station':
      return (
        <>
          <rect x="14" y="10" width="11" height="11" rx="1.5" fill="#334155" />
          <rect x="30" y="15" width="5" height="6" rx="1" fill="#f8fafc" {...stroke} />
          <rect x="8" y="21" width="32" height="18" rx="2" fill={base} {...stroke} />
        </>
      );

    case 'wine-rack':
      return (
        <>
          <rect x="12" y="8" width="24" height="33" rx="2" fill={base} {...stroke} />
          {[14, 20].map((y) => (
            <g key={y}>
              <circle cx="18" cy={y} r="2.2" fill="#166534" />
              <circle cx="24" cy={y} r="2.2" fill="#166534" />
              <circle cx="30" cy={y} r="2.2" fill="#166534" />
            </g>
          ))}
          <rect x="12" y="26" width="24" height="15" fill={dark} {...stroke} />
        </>
      );

    // --- Bathroom ---
    case 'bathtub':
      return (
        <>
          <rect x="6" y="16" width="36" height="20" rx="8" fill={base} {...stroke} />
          <rect x="10" y="20" width="28" height="12" rx="5" fill="#bae6fd" {...stroke} />
          <path d="M12 16 V12 H16" fill="none" stroke="#64748b" strokeWidth="2" strokeLinecap="round" />
        </>
      );

    case 'shower-cabin':
      return (
        <>
          <rect x="10" y="34" width="28" height="6" rx="1.5" fill="#f8fafc" {...stroke} />
          <rect x="10" y="9" width="28" height="26" rx="1.5" fill="#bae6fd" fillOpacity="0.65" stroke="#334155" strokeWidth="1.6" />
          <line x1="24" y1="9" x2="24" y2="35" stroke="#475569" strokeWidth="1.3" />
          <ellipse cx="20" cy="14" rx="5" ry="2" fill="#64748b" />
        </>
      );

    case 'bathroom-vanity':
      return (
        <>
          <path d="M17 15 H31 L29 21 H19 Z" fill="#f8fafc" {...stroke} />
          <rect x="10" y="21" width="28" height="17" rx="2" fill={base} {...stroke} />
          <rect x="12" y="38" width="3" height="4" fill={dark} />
          <rect x="33" y="38" width="3" height="4" fill={dark} />
        </>
      );

    case 'toilet':
      return (
        <>
          <rect x="15" y="9" width="18" height="14" rx="2.5" fill={base} {...stroke} />
          <ellipse cx="24" cy="29" rx="10" ry="9" fill={base} {...stroke} />
          <ellipse cx="24" cy="29" rx="6.5" ry="5.5" fill="#e2e8f0" />
        </>
      );

    case 'washing-machine':
      return (
        <>
          <rect x="10" y="9" width="28" height="31" rx="2" fill={base} {...stroke} />
          <circle cx="24" cy="26" r="8.5" fill="#334155" />
          <circle cx="24" cy="26" r="5.5" fill="#bae6fd" />
          <rect x="13" y="12" width="10" height="3.5" rx="1" fill="#cbd5e1" />
          <circle cx="32" cy="13.5" r="2" fill="#64748b" />
        </>
      );

    case 'towel-warmer':
      return (
        <>
          <line x1="15" y1="8" x2="15" y2="40" stroke="#64748b" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="33" y1="8" x2="33" y2="40" stroke="#64748b" strokeWidth="2.5" strokeLinecap="round" />
          {[12, 18, 24, 30, 36].map((y) => (
            <line key={y} x1="15" y1={y} x2="33" y2={y} stroke="#94a3b8" strokeWidth="2" />
          ))}
        </>
      );

    // --- Lighting ---
    case 'arc-lamp':
      return (
        <>
          <ellipse cx="14" cy="39" rx="6" ry="2" fill="#cbd5e1" {...stroke} />
          <path d="M14 38 V15 C14 7 33 7 35 16" fill="none" stroke={dark} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M30 16 H40 L42 22 H28 Z" fill={base} {...stroke} />
          <circle cx="35" cy="23" r="2.2" fill="#fde68a" />
        </>
      );

    case 'tripod-lamp':
      return (
        <>
          <line x1="24" y1="21" x2="12" y2="40" stroke={dark} strokeWidth="2.2" strokeLinecap="round" />
          <line x1="24" y1="21" x2="36" y2="40" stroke={dark} strokeWidth="2.2" strokeLinecap="round" />
          <line x1="24" y1="21" x2="24" y2="39" stroke={dark} strokeWidth="2" strokeLinecap="round" />
          <path d="M15 9 H33 L35 21 H13 Z" fill="#fef3c7" {...stroke} />
        </>
      );

    case 'table-lamp':
      return (
        <>
          <ellipse cx="24" cy="36" rx="6" ry="4" fill={base} {...stroke} />
          <path d="M16 12 H32 L36 27 H12 Z" fill="#fef3c7" {...stroke} />
        </>
      );

    case 'chandelier':
      return (
        <>
          <line x1="24" y1="6" x2="24" y2="20" stroke={dark} strokeWidth="2" />
          <path d="M11 24 Q24 20 37 24" fill="none" stroke={dark} strokeWidth="2" />
          <circle cx="11" cy="26" r="3.5" fill="#fef3c7" {...stroke} />
          <circle cx="24" cy="24" r="3.5" fill="#fef3c7" {...stroke} />
          <circle cx="37" cy="26" r="3.5" fill="#fef3c7" {...stroke} />
        </>
      );

    case 'sconce':
      return (
        <>
          <rect x="20" y="25" width="8" height="12" rx="3" fill={base} {...stroke} />
          <path d="M16 11 H32 L30 23 H18 Z" fill="#fef3c7" {...stroke} />
        </>
      );

    // --- Expanded Decor ---
    case 'round-rug':
      return (
        <>
          <ellipse cx="24" cy="24" rx="17" ry="11" fill={base} {...stroke} />
          <ellipse cx="24" cy="24" rx="11" ry="7" fill="none" stroke={light} strokeWidth="2" />
          <ellipse cx="24" cy="24" rx="5" ry="3" fill={light} />
        </>
      );

    case 'tall-plant':
      return (
        <>
          <circle cx="24" cy="14" r="7" fill="#3f7d4a" {...stroke} />
          <circle cx="17" cy="18" r="5.5" fill="#4f8a4f" {...stroke} />
          <circle cx="31" cy="18" r="5.5" fill="#5c9a5c" {...stroke} />
          <line x1="24" y1="18" x2="24" y2="30" stroke="#5b4332" strokeWidth="2.4" />
          <path d="M17 29 H31 L29 41 H19 Z" fill={base} {...stroke} />
        </>
      );

    case 'planter-box':
      return (
        <>
          <circle cx="15" cy="18" r="5" fill="#4f8a4f" {...stroke} />
          <circle cx="24" cy="16" r="5.5" fill="#3f7d4a" {...stroke} />
          <circle cx="33" cy="18" r="5" fill="#5c9a5c" {...stroke} />
          <rect x="7" y="22" width="34" height="16" rx="2.5" fill={base} {...stroke} />
        </>
      );

    case 'floor-mirror':
      return (
        <>
          <rect x="14" y="6" width="20" height="35" rx="9" fill={base} {...stroke} />
          <rect x="17" y="9" width="14" height="29" rx="7" fill="#e0f2fe" {...stroke} />
          <line x1="20" y1="18" x2="28" y2="12" stroke="#ffffff" strokeWidth="1.6" />
        </>
      );

    case 'fireplace':
      return (
        <>
          <rect x="6" y="10" width="36" height="4" rx="1" fill={dark} {...stroke} />
          <rect x="9" y="14" width="30" height="24" rx="1.5" fill={base} {...stroke} />
          <rect x="15" y="19" width="18" height="19" rx="2" fill="#1e293b" />
          <path d="M24 23 C27 27 28 31 24 34 C20 31 21 27 24 23 Z" fill="#f97316" />
        </>
      );

    case 'tv-screen':
      return (
        <>
          <rect x="6" y="12" width="36" height="23" rx="2" fill="#18181b" {...stroke} />
          <rect x="8.5" y="14.5" width="31" height="18" rx="1" fill="#38bdf8" fillOpacity="0.35" />
        </>
      );

    case 'wall-art':
      return (
        <>
          <rect x="8" y="10" width="32" height="28" rx="2" fill={base} {...stroke} />
          <rect x="12" y="14" width="24" height="20" fill="#faf5ee" {...stroke} />
          <rect x="15" y="17" width="8" height="11" fill="#c06c4c" />
          <circle cx="29" cy="24" r="4.5" fill="#2f4858" />
        </>
      );

    case 'vase':
      return (
        <>
          <line x1="24" y1="6" x2="24" y2="20" stroke="#c7b292" strokeWidth="1.5" />
          <line x1="24" y1="18" x2="18" y2="8" stroke="#c7b292" strokeWidth="1.5" />
          <line x1="24" y1="18" x2="30" y2="9" stroke="#c7b292" strokeWidth="1.5" />
          <path d="M20 18 H28 L31 32 C31 37 28 40 24 40 C20 40 17 37 17 32 Z" fill={base} {...stroke} />
        </>
      );

    case 'sculpture':
      return (
        <>
          <rect x="16" y="23" width="16" height="17" rx="1.5" fill={base} {...stroke} />
          <circle cx="24" cy="15" r="6.5" fill="none" stroke="#cfa857" strokeWidth="2.8" />
          <circle cx="24" cy="15" r="3" fill={dark} />
        </>
      );

    case 'piano':
      return (
        <>
          <rect x="8" y="9" width="32" height="30" rx="2" fill={base} {...stroke} />
          <rect x="8" y="22" width="32" height="5" fill="#f8fafc" {...stroke} />
          {[11, 15, 19, 23, 27, 31, 35].map((x) => (
            <line key={x} x1={x} y1="22" x2={x} y2="25" stroke="#18181b" strokeWidth="1.6" />
          ))}
        </>
      );

    case 'aquarium':
      return (
        <>
          <rect x="9" y="10" width="30" height="15" rx="1.5" fill="#7dd3fc" {...stroke} />
          <rect x="9" y="8" width="30" height="3" fill="#1e293b" />
          <rect x="9" y="25" width="30" height="15" rx="1.5" fill={base} {...stroke} />
          <circle cx="20" cy="17" r="1.5" fill="#f97316" />
          <circle cx="28" cy="19" r="1.5" fill="#facc15" />
        </>
      );

    case 'pet-bed':
      return (
        <>
          <ellipse cx="24" cy="26" rx="17" ry="10" fill={base} {...stroke} />
          <ellipse cx="24" cy="27" rx="11" ry="6" fill={pillow} {...stroke} />
        </>
      );

    default:
      return null;
  }
}
