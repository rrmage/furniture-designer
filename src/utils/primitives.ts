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
  clearcoat?: number;
  bumpScale?: number;
  advanced?: boolean;
  description?: string;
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
  readonly metalness?: number;
  readonly clearcoat?: number;
  readonly category?: string;
  readonly advanced?: boolean;
  readonly description?: string;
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
  // Advanced PBR Materials
  { name: 'Chevron Walnut', type: 'wood', color: '#6E4E37', roughness: 0.46, metalness: 0.04, clearcoat: 0.22, bumpScale: 1.05, pattern: 'chevron', advanced: true, description: 'Book-matched chevron parquet veneer' },
  { name: 'Fluted Oak', type: 'wood', color: '#BD9B74', roughness: 0.62, metalness: 0.02, bumpScale: 1.45, pattern: 'fluted_wood', advanced: true, description: 'Architectural ribbed timber slats' },
  { name: 'Charred Cedar', type: 'wood', color: '#3B3632', roughness: 0.82, metalness: 0.05, bumpScale: 1.35, pattern: 'charred_wood', advanced: true, description: 'Shou Sugi Ban scorched grain' },
  { name: 'Calacatta Gold', type: 'stone', color: '#F5F2EB', roughness: 0.16, metalness: 0.04, clearcoat: 0.65, bumpScale: 0.24, pattern: 'calacatta', advanced: true, description: 'Honed marble with warm gold veining' },
  { name: 'Split-Face Slate', type: 'stone', color: '#4E545C', roughness: 0.86, metalness: 0.06, bumpScale: 1.4, pattern: 'split_slate', advanced: true, description: 'Layered cleft mineral stone' },
  { name: 'Green Zellige', type: 'pattern', color: '#6F8E7F', roughness: 0.2, metalness: 0.06, clearcoat: 0.72, bumpScale: 1.05, pattern: 'zellige', advanced: true, description: 'Hand-glazed Moroccan ceramic tiles' },
  { name: 'Hexagon Mosaic', type: 'pattern', color: '#E8E6E1', roughness: 0.3, metalness: 0.04, clearcoat: 0.35, bumpScale: 1.0, pattern: 'hexagon', advanced: true, description: 'Interlocking honeycomb tile pattern' },
  { name: 'Porcelain Grid', type: 'pattern', color: '#DFDBD3', roughness: 0.26, metalness: 0.04, clearcoat: 0.4, bumpScale: 0.85, pattern: 'porcelain_grid', advanced: true, description: 'Precision matte architectural grid' },
  { name: 'Ivory Bouclé', type: 'fabric', color: '#EDE7DC', roughness: 0.96, metalness: 0.0, bumpScale: 1.35, pattern: 'boucle', advanced: true, description: 'Tactile looped upholstery yarn' },
  { name: 'Herringbone Tweed', type: 'fabric', color: '#7D7A72', roughness: 0.92, metalness: 0.0, bumpScale: 1.15, pattern: 'tweed', advanced: true, description: 'Dense woven wool twill fabric' },
  { name: 'Acoustic Felt', type: 'fabric', color: '#586069', roughness: 0.96, metalness: 0.0, bumpScale: 1.25, pattern: 'acoustic_felt', advanced: true, description: 'Ribbed sound-absorbing panel felt' },
  { name: 'Ribbed Brass', type: 'metal', color: '#C9A255', roughness: 0.24, metalness: 0.94, bumpScale: 1.1, pattern: 'ribbed_metal', advanced: true, description: 'Fluted satin architectural brass' },
  { name: 'Corten Steel', type: 'metal', color: '#8E472D', roughness: 0.84, metalness: 0.42, bumpScale: 1.15, pattern: 'corten', advanced: true, description: 'Weathered architectural patina' },
  { name: 'Venetian Plaster', type: 'stone', color: '#E4DCD1', roughness: 0.38, metalness: 0.04, clearcoat: 0.35, bumpScale: 0.42, pattern: 'venetian_plaster', advanced: true, description: 'Hand-troweled satin lime plaster' },
  { name: 'Limewash', type: 'stone', color: '#D7CFC3', roughness: 0.88, metalness: 0.0, bumpScale: 0.6, pattern: 'limewash', advanced: true, description: 'Clouded mineral matte wall wash' },
  { name: 'Board Concrete', type: 'stone', color: '#9D9A93', roughness: 0.86, metalness: 0.02, bumpScale: 1.2, pattern: 'board_concrete', advanced: true, description: 'Cast concrete with timber form lines' },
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
  { id: 'hardwood', name: 'Hardwood Plank', pattern: 'hardwood', roughness: 0.52, bumpScale: 0.9, category: 'wood', description: 'Classic straight oak planks' },
  { id: 'herringbone', name: 'Herringbone Parquet', pattern: 'herringbone', roughness: 0.48, bumpScale: 1.0, category: 'wood', description: 'Angled European parquet' },
  { id: 'chevron', name: 'Chevron Walnut', pattern: 'chevron', roughness: 0.42, bumpScale: 1.05, clearcoat: 0.25, category: 'wood', advanced: true, description: 'Continuous V-joint parquet' },
  { id: 'charred_wood', name: 'Charred Cedar', pattern: 'charred_wood', roughness: 0.78, bumpScale: 1.25, category: 'wood', advanced: true, description: 'Dark textured plank decking' },
  { id: 'tile', name: 'Ceramic Tile', pattern: 'tile', roughness: 0.34, bumpScale: 0.95, category: 'stone', description: 'Large-format matte ceramic' },
  { id: 'travertine', name: 'Travertine Stone', pattern: 'travertine', roughness: 0.68, bumpScale: 0.85, category: 'stone', description: 'Warm banded natural stone' },
  { id: 'terrazzo', name: 'Terrazzo', pattern: 'terrazzo', roughness: 0.38, bumpScale: 0.55, category: 'stone', description: 'Speckled mineral aggregate' },
  { id: 'marble', name: 'Veined Marble', pattern: 'marble', roughness: 0.25, bumpScale: 0.25, clearcoat: 0.4, category: 'stone', description: 'Polished classic white marble' },
  { id: 'calacatta', name: 'Calacatta Gold', pattern: 'calacatta', roughness: 0.16, bumpScale: 0.26, clearcoat: 0.65, category: 'stone', advanced: true, description: 'Luxury gold-veined marble slab' },
  { id: 'hexagon', name: 'Hexagon Mosaic', pattern: 'hexagon', roughness: 0.28, bumpScale: 1.05, clearcoat: 0.3, category: 'pattern', advanced: true, description: 'Honeycomb porcelain mosaic' },
  { id: 'porcelain_grid', name: 'Porcelain Grid', pattern: 'porcelain_grid', roughness: 0.24, bumpScale: 0.85, clearcoat: 0.38, category: 'pattern', advanced: true, description: 'Architectural rect-grid tile' },
  { id: 'split_slate', name: 'Split-Face Slate', pattern: 'split_slate', roughness: 0.82, bumpScale: 1.35, category: 'stone', advanced: true, description: 'Cleft charcoal slate floor' },
  { id: 'concrete', name: 'Polished Concrete', pattern: 'concrete', roughness: 0.62, bumpScale: 0.7, category: 'stone', description: 'Troweled industrial concrete' },
  { id: 'carpet', name: 'Woven Carpet', pattern: 'carpet', roughness: 0.96, bumpScale: 1.25, category: 'fabric', description: 'Soft low-pile loop carpet' },
  { id: 'boucle', name: 'Bouclé Weave', pattern: 'boucle', roughness: 0.95, bumpScale: 1.3, category: 'fabric', advanced: true, description: 'Cozy looped textile rug finish' },
]);

export const WALL_TEXTURES: readonly SurfaceTextureOption[] = Object.freeze([
  { id: 'plaster', name: 'Smooth Plaster', pattern: 'plaster', roughness: 0.88, bumpScale: 0.35, category: 'stone', description: 'Subtle matte painted drywall' },
  { id: 'venetian_plaster', name: 'Venetian Plaster', pattern: 'venetian_plaster', roughness: 0.36, bumpScale: 0.45, clearcoat: 0.35, category: 'stone', advanced: true, description: 'Burnished satin lime trowel' },
  { id: 'limewash', name: 'Limewash', pattern: 'limewash', roughness: 0.9, bumpScale: 0.58, category: 'stone', advanced: true, description: 'Soft brushed mineral clouds' },
  { id: 'brick', name: 'Exposed Brick', pattern: 'brick', roughness: 0.94, bumpScale: 1.35, category: 'stone', description: 'Classic running-bond masonry' },
  { id: 'subway', name: 'Subway Tile', pattern: 'subway', roughness: 0.28, bumpScale: 0.95, clearcoat: 0.45, category: 'pattern', description: 'Beveled offset ceramic tile' },
  { id: 'zellige', name: 'Green Zellige', pattern: 'zellige', roughness: 0.2, bumpScale: 1.05, clearcoat: 0.72, category: 'pattern', advanced: true, description: 'Irregular glossy handmade tile' },
  { id: 'hexagon', name: 'Hexagon Mosaic', pattern: 'hexagon', roughness: 0.28, bumpScale: 1.05, clearcoat: 0.35, category: 'pattern', advanced: true, description: 'Honeycomb accent wall tile' },
  { id: 'linen', name: 'Linen Wallpaper', pattern: 'linen', roughness: 0.92, bumpScale: 0.65, category: 'fabric', description: 'Fine woven grasscloth wall' },
  { id: 'acoustic_felt', name: 'Acoustic Felt Slats', pattern: 'acoustic_felt', roughness: 0.96, bumpScale: 1.3, category: 'fabric', advanced: true, description: 'Ribbed sound-absorbing wall' },
  { id: 'slats', name: 'Wood Slat Panel', pattern: 'slats', roughness: 0.66, bumpScale: 1.2, category: 'wood', description: 'Vertical architectural battens' },
  { id: 'fluted_wood', name: 'Fluted Oak Panel', pattern: 'fluted_wood', roughness: 0.58, bumpScale: 1.45, category: 'wood', advanced: true, description: 'Tightly reeded timber cladding' },
  { id: 'concrete', name: 'Raw Concrete', pattern: 'concrete', roughness: 0.92, bumpScale: 0.8, category: 'stone', description: 'Exposed studio concrete wall' },
  { id: 'board_concrete', name: 'Board-Formed Concrete', pattern: 'board_concrete', roughness: 0.86, bumpScale: 1.25, category: 'stone', advanced: true, description: 'Plank-imprinted architectural wall' },
  { id: 'calacatta', name: 'Calacatta Slab', pattern: 'calacatta', roughness: 0.16, bumpScale: 0.25, clearcoat: 0.62, category: 'stone', advanced: true, description: 'Book-matched feature marble' },
  { id: 'geometric', name: 'Geometric Tile', pattern: 'geometric', roughness: 0.45, bumpScale: 0.7, category: 'pattern', description: 'Bold diamond ceramic motif' },
  { id: 'ribbed_metal', name: 'Ribbed Brass Panel', pattern: 'ribbed_metal', roughness: 0.24, metalness: 0.92, bumpScale: 1.15, category: 'metal', advanced: true, description: 'Fluted metallic accent cladding' },
  { id: 'corten', name: 'Corten Feature Wall', pattern: 'corten', roughness: 0.84, metalness: 0.42, bumpScale: 1.15, category: 'metal', advanced: true, description: 'Oxidized architectural steel' },
]);
