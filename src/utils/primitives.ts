export interface PrimitiveItem {
  name: string;
  type: string;
  width: number;
  depth: number;
  height: number;
  price: number;
  color: string;
  icon: string;
}

export interface TextureDefinition {
  name: string;
  type: string;
  color: string;
  roughness: number;
  metalness: number;
  pattern: string;
  transparent?: boolean;
  opacity?: number;
}

export interface MaterialCategory {
  name: string;
  type: string;
  icon: string;
}

export interface SurfaceTextureOption {
  readonly id: string;
  readonly name: string;
  readonly pattern: string;
  readonly roughness: number;
  readonly bumpScale: number;
}

export const PRIMITIVES: PrimitiveItem[] = [
  {
    name: 'Cube',
    type: 'cube',
    width: 50,
    depth: 50,
    height: 50,
    price: 10,
    color: '#8B7355',
    icon: '🧊',
  },
  {
    name: 'Cylinder',
    type: 'cylinder',
    width: 40,
    depth: 40,
    height: 60,
    price: 15,
    color: '#A0522D',
    icon: '🛢️',
  },
  {
    name: 'Sphere',
    type: 'sphere',
    width: 40,
    depth: 40,
    height: 40,
    price: 12,
    color: '#654321',
    icon: '⚪',
  },
  {
    name: 'Cone',
    type: 'cone',
    width: 40,
    depth: 40,
    height: 60,
    price: 12,
    color: '#5D4E37',
    icon: '🔺',
  },
  {
    name: 'Torus',
    type: 'torus',
    width: 50,
    depth: 50,
    height: 10,
    price: 18,
    color: '#8B4513',
    icon: '🍩',
  },
  {
    name: 'Plane',
    type: 'plane',
    width: 100,
    depth: 100,
    height: 2,
    price: 5,
    color: '#C4A574',
    icon: '📄',
  },
];

export const TEXTURES: TextureDefinition[] = [
  { name: 'Oak Wood', type: 'wood', color: '#C4A574', roughness: 0.7, metalness: 0.1, pattern: 'wood' },
  { name: 'Walnut Wood', type: 'wood', color: '#5D4E37', roughness: 0.6, metalness: 0.1, pattern: 'wood' },
  { name: 'Mahogany Wood', type: 'wood', color: '#8B4513', roughness: 0.6, metalness: 0.1, pattern: 'wood' },
  { name: 'Pine Wood', type: 'wood', color: '#DEB887', roughness: 0.8, metalness: 0.0, pattern: 'wood' },
  { name: 'Brushed Steel', type: 'metal', color: '#B0B0B0', roughness: 0.3, metalness: 0.9, pattern: 'brushed' },
  { name: 'Polished Chrome', type: 'metal', color: '#E8E8E8', roughness: 0.1, metalness: 1.0, pattern: 'polished' },
  { name: 'Bronze', type: 'metal', color: '#CD7F32', roughness: 0.4, metalness: 0.8, pattern: 'metal' },
  { name: 'Gold', type: 'metal', color: '#FFD700', roughness: 0.2, metalness: 1.0, pattern: 'polished' },
  { name: 'Fabric Beige', type: 'fabric', color: '#D4C5B9', roughness: 0.9, metalness: 0.0, pattern: 'fabric' },
  { name: 'Fabric Gray', type: 'fabric', color: '#808080', roughness: 0.9, metalness: 0.0, pattern: 'fabric' },
  { name: 'Fabric Blue', type: 'fabric', color: '#4A5568', roughness: 0.9, metalness: 0.0, pattern: 'fabric' },
  { name: 'Leather Brown', type: 'leather', color: '#6F4E37', roughness: 0.5, metalness: 0.0, pattern: 'leather' },
  { name: 'Leather Black', type: 'leather', color: '#1C1C1C', roughness: 0.5, metalness: 0.0, pattern: 'leather' },
  { name: 'Leather Red', type: 'leather', color: '#8B0000', roughness: 0.5, metalness: 0.0, pattern: 'leather' },
  { name: 'Plastic White', type: 'plastic', color: '#F5F5F5', roughness: 0.4, metalness: 0.0, pattern: 'smooth' },
  { name: 'Plastic Black', type: 'plastic', color: '#2C2C2C', roughness: 0.4, metalness: 0.0, pattern: 'smooth' },
  { name: 'Glass Clear', type: 'glass', color: '#E0F0FF', roughness: 0.1, metalness: 0.0, transparent: true, opacity: 0.3, pattern: 'glass' },
  { name: 'Marble White', type: 'stone', color: '#F0F0F0', roughness: 0.3, metalness: 0.0, pattern: 'marble' },
  { name: 'Granite', type: 'stone', color: '#696969', roughness: 0.5, metalness: 0.0, pattern: 'granite' },
  { name: 'Dark Oak', type: 'wood', color: '#4E342E', roughness: 0.65, metalness: 0.05, pattern: 'wood' },
  { name: 'Fabric Oat', type: 'fabric', color: '#C8B79E', roughness: 0.95, metalness: 0.0, pattern: 'fabric' },
  { name: 'Fabric Green', type: 'fabric', color: '#5F7A61', roughness: 0.95, metalness: 0.0, pattern: 'fabric' },
  { name: 'Fabric Terracotta', type: 'fabric', color: '#B55239', roughness: 0.95, metalness: 0.0, pattern: 'fabric' },
  { name: 'Velvet Blue', type: 'fabric', color: '#2E3A59', roughness: 0.8, metalness: 0.0, pattern: 'fabric' },
  { name: 'Glass Smoked', type: 'glass', color: '#3A3F45', roughness: 0.08, metalness: 0.0, transparent: true, opacity: 0.45, pattern: 'glass' },
  { name: 'Concrete', type: 'stone', color: '#A8A29A', roughness: 0.9, metalness: 0.0, pattern: 'concrete' },
  { name: 'Travertine', type: 'stone', color: '#DCD0BD', roughness: 0.72, metalness: 0.0, pattern: 'travertine' },
  { name: 'Herringbone Oak', type: 'pattern', color: '#C6A47E', roughness: 0.58, metalness: 0.04, pattern: 'herringbone' },
  { name: 'Terrazzo', type: 'pattern', color: '#EAE5DD', roughness: 0.42, metalness: 0.02, pattern: 'terrazzo' },
  { name: 'Moroccan Tile', type: 'pattern', color: '#DFE4E8', roughness: 0.35, metalness: 0.05, pattern: 'geometric' },
  { name: 'Subway Tile', type: 'pattern', color: '#F2F3F4', roughness: 0.25, metalness: 0.04, pattern: 'subway' },
  { name: 'Exposed Brick', type: 'pattern', color: '#A96650', roughness: 0.92, metalness: 0.0, pattern: 'brick' },
  { name: 'Woven Cane', type: 'pattern', color: '#CFAF82', roughness: 0.85, metalness: 0.0, pattern: 'cane' },
  { name: 'Vertical Slats', type: 'pattern', color: '#A8825C', roughness: 0.65, metalness: 0.04, pattern: 'slats' },
];

export const MATERIAL_CATEGORIES: MaterialCategory[] = [
  { name: 'Wood', type: 'wood', icon: '🌳' },
  { name: 'Metal', type: 'metal', icon: '🔩' },
  { name: 'Fabric', type: 'fabric', icon: '🧵' },
  { name: 'Leather', type: 'leather', icon: '👜' },
  { name: 'Plastic', type: 'plastic', icon: '🧪' },
  { name: 'Glass', type: 'glass', icon: '🪟' },
  { name: 'Stone', type: 'stone', icon: '🪨' },
  { name: 'Patterns', type: 'pattern', icon: '◈' },
];

export const FLOOR_TEXTURES: readonly SurfaceTextureOption[] = Object.freeze([
  { id: 'hardwood', name: 'Hardwood Plank', pattern: 'hardwood', roughness: 0.52, bumpScale: 0.9 },
  { id: 'herringbone', name: 'Herringbone Parquet', pattern: 'herringbone', roughness: 0.48, bumpScale: 1.0 },
  { id: 'tile', name: 'Ceramic Tile', pattern: 'tile', roughness: 0.34, bumpScale: 0.95 },
  { id: 'travertine', name: 'Travertine Stone', pattern: 'travertine', roughness: 0.68, bumpScale: 0.85 },
  { id: 'terrazzo', name: 'Terrazzo', pattern: 'terrazzo', roughness: 0.38, bumpScale: 0.55 },
  { id: 'marble', name: 'Veined Marble', pattern: 'marble', roughness: 0.25, bumpScale: 0.25 },
  { id: 'concrete', name: 'Polished Concrete', pattern: 'concrete', roughness: 0.62, bumpScale: 0.7 },
  { id: 'carpet', name: 'Woven Carpet', pattern: 'carpet', roughness: 0.96, bumpScale: 1.25 },
]);

export const WALL_TEXTURES: readonly SurfaceTextureOption[] = Object.freeze([
  { id: 'plaster', name: 'Smooth Plaster', pattern: 'plaster', roughness: 0.88, bumpScale: 0.35 },
  { id: 'brick', name: 'Exposed Brick', pattern: 'brick', roughness: 0.94, bumpScale: 1.35 },
  { id: 'subway', name: 'Subway Tile', pattern: 'subway', roughness: 0.28, bumpScale: 0.95 },
  { id: 'linen', name: 'Linen Wallpaper', pattern: 'linen', roughness: 0.92, bumpScale: 0.65 },
  { id: 'slats', name: 'Wood Slat Panel', pattern: 'slats', roughness: 0.66, bumpScale: 1.2 },
  { id: 'concrete', name: 'Raw Concrete', pattern: 'concrete', roughness: 0.92, bumpScale: 0.8 },
  { id: 'geometric', name: 'Geometric Tile', pattern: 'geometric', roughness: 0.45, bumpScale: 0.7 },
]);
