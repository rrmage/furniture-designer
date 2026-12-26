import type { OpeningKind } from '../types/domain';

export interface CatalogItem {
  name: string;
  type: string;
  width: number;
  depth: number;
  height: number;
  price: number;
  color: string;
  material?: string;
  isOpening?: boolean;
  kind?: OpeningKind;
  sillHeight?: number;
  hinge?: 'left' | 'right';
  swing?: 'in' | 'out';
  openAngle?: number;
  archTop?: boolean;
  frameColor?: string;
  leafColor?: string;
  isPartition?: boolean;
  matchRoomWall?: boolean;
  roughness?: number;
  metalness?: number;
}

export interface CatalogCategory {
  category: string;
  items: CatalogItem[];
}

export interface MaterialSwatch {
  name: string;
  color: string;
  type: string;
}

export interface RoomPreset {
  name: string;
  width: number;
  height: number;
  height3D: number;
}

export const FURNITURE_CATALOG: CatalogCategory[] = [
  {
    category: 'Doors, Windows & Walls',
    items: [
      { name: 'Interior Door', type: 'door', kind: 'door', isOpening: true, width: 90, depth: 12, height: 210, sillHeight: 0, hinge: 'left', swing: 'in', openAngle: 65, price: 240, color: '#d4b896', frameColor: '#f4f1ea', leafColor: '#d4b896' },
      { name: 'Double Door', type: 'double-door', kind: 'double-door', isOpening: true, width: 160, depth: 12, height: 210, sillHeight: 0, swing: 'in', openAngle: 55, price: 420, color: '#e7e1d7', frameColor: '#f4f1ea', leafColor: '#e7e1d7' },
      { name: 'Sliding Door', type: 'sliding-door', kind: 'sliding-door', isOpening: true, width: 180, depth: 12, height: 215, sillHeight: 0, hinge: 'left', openAngle: 45, price: 540, color: '#cfe4f2', frameColor: '#2c3138', leafColor: '#cfe4f2' },
      { name: 'Archway / Opening', type: 'opening', kind: 'opening', isOpening: true, width: 130, depth: 12, height: 220, sillHeight: 0, archTop: true, price: 180, color: '#e8e2d8', frameColor: '#e8e2d8', leafColor: '#e8e2d8' },
      { name: 'Window', type: 'window', kind: 'window', isOpening: true, width: 140, depth: 12, height: 130, sillHeight: 85, price: 290, color: '#cde4f5', frameColor: '#f7f8fa', leafColor: '#cde4f5' },
      { name: 'Panoramic Window', type: 'window-wide', kind: 'window-wide', isOpening: true, width: 220, depth: 12, height: 165, sillHeight: 45, price: 620, color: '#cde4f5', frameColor: '#2b3036', leafColor: '#cde4f5' },
      { name: 'Partition Wall', type: 'partition', isPartition: true, matchRoomWall: true, width: 200, depth: 12, height: 270, price: 320, color: '#eee9e1', material: 'Plastic White' },
      { name: 'Half Wall', type: 'half-wall', isPartition: true, matchRoomWall: true, width: 180, depth: 12, height: 115, price: 210, color: '#eee9e1', material: 'Plastic White' },
      { name: 'Glass Loft Wall', type: 'glass-partition', isPartition: true, width: 200, depth: 8, height: 260, price: 680, color: '#2b3036', roughness: 0.25, metalness: 0.55 },
      { name: 'Slat Divider', type: 'slat-partition', isPartition: true, width: 160, depth: 10, height: 260, price: 460, color: '#C4A574', material: 'Oak Wood' },
    ],
  },
  {
    category: 'Seating',
    items: [
      { name: 'Sofa', type: 'sofa', width: 200, depth: 90, height: 80, price: 599, color: '#C8B79E', material: 'Fabric Oat' },
      { name: 'Loveseat', type: 'sofa-loveseat', width: 150, depth: 85, height: 78, price: 479, color: '#EDE7DC', material: 'Ivory Bouclé' },
      { name: 'Corner Sofa', type: 'sofa-corner', width: 260, depth: 200, height: 80, price: 1099, color: '#5F7A61', material: 'Fabric Green' },
      { name: 'Chaise Lounge', type: 'chaise-lounge', width: 85, depth: 165, height: 78, price: 529, color: '#2E3A59', material: 'Velvet Blue' },
      { name: 'Armchair', type: 'armchair', width: 80, depth: 80, height: 90, price: 299, color: '#B55239', material: 'Fabric Terracotta' },
      { name: 'Lounge Chair', type: 'lounge-chair', width: 76, depth: 82, height: 74, price: 349, color: '#6F4E37', material: 'Leather Brown' },
      { name: 'Chair', type: 'chair', width: 50, depth: 50, height: 95, price: 89, color: '#8B4513', material: 'Mahogany Wood' },
      { name: 'Office Chair', type: 'office-chair', width: 62, depth: 62, height: 105, price: 259, color: '#1C1C1C', material: 'Leather Black' },
      { name: 'Bar Stool', type: 'bar-stool', width: 42, depth: 42, height: 95, price: 119, color: '#6F4E37', material: 'Leather Brown' },
      { name: 'Stool', type: 'stool', width: 40, depth: 40, height: 45, price: 49, color: '#5D4E37', material: 'Walnut Wood' },
      { name: 'Bench', type: 'bench', width: 120, depth: 40, height: 45, price: 179, color: '#4E342E', material: 'Dark Oak' },
      { name: 'Ottoman Bench', type: 'ottoman', width: 105, depth: 50, height: 44, price: 219, color: '#7D7A72', material: 'Herringbone Tweed' },
      { name: 'Pouf', type: 'pouf', width: 60, depth: 60, height: 40, price: 79, color: '#2E3A59', material: 'Velvet Blue' },
    ],
  },
  {
    category: 'Tables',
    items: [
      { name: 'Dining Table', type: 'table', width: 160, depth: 90, height: 75, price: 449, color: '#C4A574', material: 'Oak Wood' },
      { name: 'Oval Dining Table', type: 'oval-table', width: 185, depth: 95, height: 75, price: 589, color: '#5D4E37', material: 'Walnut Wood' },
      { name: 'Round Table', type: 'round-table', width: 120, depth: 120, height: 75, price: 499, color: '#C4A574', material: 'Oak Wood' },
      { name: 'Coffee Table', type: 'coffee-table', width: 120, depth: 60, height: 45, price: 199, color: '#5D4E37', material: 'Walnut Wood' },
      { name: 'Nesting Tables', type: 'nesting-tables', width: 85, depth: 85, height: 48, price: 239, color: '#F5F2EB', material: 'Calacatta Gold' },
      { name: 'Desk', type: 'desk', width: 140, depth: 70, height: 75, price: 349, color: '#8B4513', material: 'Mahogany Wood' },
      { name: 'L-Shaped Desk', type: 'corner-desk', width: 160, depth: 140, height: 75, price: 489, color: '#4E342E', material: 'Dark Oak' },
      { name: 'Bar Table', type: 'bar-table', width: 140, depth: 60, height: 105, price: 329, color: '#C4A574', material: 'Oak Wood' },
      { name: 'Console Table', type: 'console-table', width: 120, depth: 35, height: 80, price: 279, color: '#4E342E', material: 'Dark Oak' },
      { name: 'Vanity Table', type: 'vanity-table', width: 110, depth: 45, height: 135, price: 399, color: '#F5F5F5', material: 'Plastic White' },
      { name: 'Nightstand', type: 'nightstand', width: 50, depth: 40, height: 60, price: 129, color: '#C4A574', material: 'Oak Wood' },
      { name: 'Side Table', type: 'side-table', width: 45, depth: 45, height: 55, price: 99, color: '#8B4513', material: 'Mahogany Wood' },
    ],
  },
  {
    category: 'Storage',
    items: [
      { name: 'Bookshelf', type: 'bookshelf', width: 100, depth: 30, height: 200, price: 279, color: '#8B4513', material: 'Mahogany Wood' },
      { name: 'Cube Shelving', type: 'shelving-unit', width: 145, depth: 39, height: 145, price: 219, color: '#F5F5F5', material: 'Plastic White' },
      { name: 'Wardrobe', type: 'wardrobe', width: 150, depth: 60, height: 220, price: 699, color: '#4E342E', material: 'Dark Oak' },
      { name: 'Sliding Wardrobe', type: 'sliding-wardrobe', width: 200, depth: 65, height: 225, price: 899, color: '#C4A574', material: 'Oak Wood' },
      { name: 'Glass Vitrine', type: 'display-cabinet', width: 90, depth: 42, height: 195, price: 549, color: '#2C2C2C', material: 'Plastic Black' },
      { name: 'Cabinet', type: 'cabinet', width: 120, depth: 40, height: 80, price: 249, color: '#5D4E37', material: 'Walnut Wood' },
      { name: 'TV Stand', type: 'tv-stand', width: 180, depth: 45, height: 50, price: 329, color: '#BD9B74', material: 'Fluted Oak' },
      { name: 'Dresser', type: 'dresser', width: 140, depth: 50, height: 85, price: 549, color: '#C4A574', material: 'Oak Wood' },
      { name: 'Sideboard', type: 'sideboard', width: 180, depth: 45, height: 80, price: 599, color: '#CFAF82', material: 'Woven Cane' },
      { name: 'Shoe Cabinet', type: 'shoe-rack', width: 90, depth: 30, height: 110, price: 189, color: '#F5F5F5', material: 'Plastic White' },
      { name: 'Coat Stand', type: 'coat-rack', width: 45, depth: 45, height: 178, price: 99, color: '#2C2C2C', material: 'Brushed Steel' },
    ],
  },
  {
    category: 'Beds',
    items: [
      { name: 'Single Bed', type: 'bed-single', width: 100, depth: 200, height: 50, price: 399, color: '#D4C5B9', material: 'Fabric Beige' },
      { name: 'Double Bed', type: 'bed-double', width: 160, depth: 200, height: 50, price: 599, color: '#A9A9A9', material: 'Fabric Gray' },
      { name: 'King Bed', type: 'bed-king', width: 180, depth: 200, height: 50, price: 799, color: '#4A5568', material: 'Fabric Blue' },
      { name: 'Canopy Bed', type: 'canopy-bed', width: 170, depth: 210, height: 210, price: 1199, color: '#2C2C2C', material: 'Plastic Black' },
      { name: 'Bunk Bed', type: 'bunk-bed', width: 100, depth: 200, height: 170, price: 699, color: '#C4A574', material: 'Oak Wood' },
      { name: 'Daybed', type: 'daybed', width: 95, depth: 200, height: 80, price: 459, color: '#EDE7DC', material: 'Ivory Bouclé' },
      { name: 'Sofa Bed', type: 'sofa-bed', width: 200, depth: 145, height: 82, price: 749, color: '#808080', material: 'Fabric Gray' },
      { name: 'Baby Crib', type: 'crib', width: 75, depth: 135, height: 95, price: 329, color: '#DEB887', material: 'Pine Wood' },
    ],
  },
  {
    category: 'Kitchen',
    items: [
      { name: 'Kitchen Base Cabinet', type: 'kitchen-counter', width: 120, depth: 60, height: 90, price: 420, color: '#F5F5F5', material: 'Plastic White' },
      { name: 'Kitchen Sink Unit', type: 'kitchen-sink', width: 100, depth: 60, height: 90, price: 490, color: '#F5F5F5', material: 'Plastic White' },
      { name: 'Stove & Oven', type: 'stove', width: 60, depth: 60, height: 90, price: 540, color: '#B0B0B0', material: 'Brushed Steel' },
      { name: 'Refrigerator', type: 'fridge', width: 72, depth: 70, height: 195, price: 890, color: '#B0B0B0', material: 'Brushed Steel' },
      { name: 'Dishwasher', type: 'dishwasher', width: 60, depth: 60, height: 85, price: 460, color: '#B0B0B0', material: 'Brushed Steel' },
      { name: 'Kitchen Island', type: 'kitchen-island', width: 160, depth: 90, height: 92, price: 790, color: '#F5F2EB', material: 'Calacatta Gold' },
      { name: 'Coffee Bar Cabinet', type: 'coffee-station', width: 95, depth: 48, height: 92, price: 380, color: '#5D4E37', material: 'Walnut Wood' },
      { name: 'Wine Rack Cabinet', type: 'wine-rack', width: 70, depth: 36, height: 115, price: 299, color: '#4E342E', material: 'Dark Oak' },
    ],
  },
  {
    category: 'Bathroom',
    items: [
      { name: 'Bathtub', type: 'bathtub', width: 170, depth: 75, height: 60, price: 690, color: '#F5F5F5', material: 'Plastic White' },
      { name: 'Walk-In Shower', type: 'shower-cabin', width: 100, depth: 100, height: 210, price: 760, color: '#E0F0FF', material: 'Glass Clear' },
      { name: 'Bathroom Vanity', type: 'bathroom-vanity', width: 85, depth: 48, height: 85, price: 420, color: '#BD9B74', material: 'Fluted Oak' },
      { name: 'Toilet', type: 'toilet', width: 40, depth: 68, height: 78, price: 260, color: '#F5F5F5', material: 'Plastic White' },
      { name: 'Washing Machine', type: 'washing-machine', width: 60, depth: 60, height: 85, price: 520, color: '#F5F5F5', material: 'Plastic White' },
      { name: 'Heated Towel Rail', type: 'towel-warmer', width: 55, depth: 12, height: 120, price: 190, color: '#E8E8E8', material: 'Polished Chrome' },
    ],
  },
  {
    category: 'Lighting',
    items: [
      { name: 'Floor Lamp', type: 'floor-lamp', width: 40, depth: 40, height: 170, price: 129, color: '#CD7F32', material: 'Bronze' },
      { name: 'Arc Floor Lamp', type: 'arc-lamp', width: 46, depth: 135, height: 205, price: 249, color: '#C9A255', material: 'Ribbed Brass' },
      { name: 'Tripod Studio Lamp', type: 'tripod-lamp', width: 56, depth: 56, height: 165, price: 179, color: '#2C2C2C', material: 'Plastic Black' },
      { name: 'Table Lamp', type: 'table-lamp', width: 32, depth: 32, height: 52, price: 79, color: '#DCD0BD', material: 'Travertine' },
      { name: 'Chandelier', type: 'chandelier', width: 75, depth: 75, height: 65, price: 349, color: '#C9A255', material: 'Ribbed Brass' },
      { name: 'Wall Sconce', type: 'sconce', width: 24, depth: 16, height: 38, price: 89, color: '#FFD700', material: 'Gold' },
    ],
  },
  {
    category: 'Decor',
    items: [
      { name: 'Rug', type: 'rug', width: 200, depth: 140, height: 2, price: 149, color: '#B55239', material: 'Fabric Terracotta' },
      { name: 'Round Rug', type: 'round-rug', width: 180, depth: 180, height: 2, price: 169, color: '#C8B79E', material: 'Fabric Oat' },
      { name: 'Plant', type: 'plant', width: 40, depth: 40, height: 90, price: 59, color: '#B55239', material: 'Fabric Terracotta' },
      { name: 'Tall Ficus', type: 'tall-plant', width: 55, depth: 55, height: 165, price: 129, color: '#EAE5DD', material: 'Terrazzo' },
      { name: 'Planter Box', type: 'planter-box', width: 95, depth: 32, height: 65, price: 139, color: '#A8A29A', material: 'Concrete' },
      { name: 'Full-Length Mirror', type: 'floor-mirror', width: 70, depth: 42, height: 175, price: 219, color: '#C9A255', material: 'Ribbed Brass' },
      { name: 'Modern Fireplace', type: 'fireplace', width: 130, depth: 40, height: 105, price: 899, color: '#F5F2EB', material: 'Calacatta Gold' },
      { name: 'Wall-Mount TV', type: 'tv-screen', width: 145, depth: 10, height: 85, price: 699, color: '#1C1C1C', material: 'Plastic Black' },
      { name: 'Framed Wall Art', type: 'wall-art', width: 110, depth: 6, height: 80, price: 159, color: '#C4A574', material: 'Oak Wood' },
      { name: 'Floor Vase', type: 'vase', width: 32, depth: 32, height: 75, price: 69, color: '#DCD0BD', material: 'Travertine' },
      { name: 'Pedestal Sculpture', type: 'sculpture', width: 42, depth: 42, height: 135, price: 289, color: '#F0F0F0', material: 'Marble White' },
      { name: 'Upright Piano', type: 'piano', width: 145, depth: 60, height: 115, price: 1490, color: '#2C2C2C', material: 'Plastic Black' },
      { name: 'Aquarium Cabinet', type: 'aquarium', width: 120, depth: 45, height: 135, price: 649, color: '#4E342E', material: 'Dark Oak' },
      { name: 'Pet Lounge Bed', type: 'pet-bed', width: 80, depth: 60, height: 18, price: 79, color: '#C8B79E', material: 'Fabric Oat' },
    ],
  },
];

export const MATERIALS: MaterialSwatch[] = [
  { name: 'Oak', color: '#C4A574', type: 'wood' },
  { name: 'Walnut', color: '#5D4E37', type: 'wood' },
  { name: 'Mahogany', color: '#8B4513', type: 'wood' },
  { name: 'White', color: '#F5F5F5', type: 'painted' },
  { name: 'Black', color: '#2C2C2C', type: 'painted' },
  { name: 'Gray', color: '#808080', type: 'painted' },
  { name: 'Fabric Beige', color: '#D4C5B9', type: 'fabric' },
  { name: 'Fabric Gray', color: '#A9A9A9', type: 'fabric' },
  { name: 'Leather Brown', color: '#6F4E37', type: 'leather' },
  { name: 'Leather Black', color: '#1C1C1C', type: 'leather' },
];

export const ROOM_PRESETS: RoomPreset[] = [
  { name: 'Small Room', width: 300, height: 300, height3D: 250 },
  { name: 'Medium Room', width: 500, height: 400, height3D: 270 },
  { name: 'Large Room', width: 700, height: 500, height3D: 300 },
  { name: 'Living Room', width: 600, height: 450, height3D: 280 },
  { name: 'Bedroom', width: 400, height: 400, height3D: 270 },
];
