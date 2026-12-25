export const FURNITURE_CATALOG = [
  {
    category: 'Seating',
    items: [
      { name: 'Sofa', type: 'sofa', width: 200, depth: 90, height: 80, price: 599, color: '#C8B79E', material: 'Fabric Oat' },
      { name: 'Armchair', type: 'armchair', width: 80, depth: 80, height: 90, price: 299, color: '#B55239', material: 'Fabric Terracotta' },
      { name: 'Chair', type: 'chair', width: 50, depth: 50, height: 95, price: 89, color: '#8B4513', material: 'Mahogany Wood' },
      { name: 'Stool', type: 'stool', width: 40, depth: 40, height: 45, price: 49, color: '#5D4E37', material: 'Walnut Wood' },
      { name: 'Corner Sofa', type: 'sofa-corner', width: 260, depth: 200, height: 80, price: 1099, color: '#5F7A61', material: 'Fabric Green' },
      { name: 'Bench', type: 'bench', width: 120, depth: 40, height: 45, price: 179, color: '#4E342E', material: 'Dark Oak' },
      { name: 'Pouf', type: 'pouf', width: 60, depth: 60, height: 40, price: 79, color: '#2E3A59', material: 'Velvet Blue' },
    ]
  },
  {
    category: 'Tables',
    items: [
      { name: 'Dining Table', type: 'table', width: 160, depth: 90, height: 75, price: 449, color: '#C4A574', material: 'Oak Wood' },
      { name: 'Coffee Table', type: 'coffee-table', width: 120, depth: 60, height: 45, price: 199, color: '#5D4E37', material: 'Walnut Wood' },
      { name: 'Desk', type: 'desk', width: 140, depth: 70, height: 75, price: 349, color: '#8B4513', material: 'Mahogany Wood' },
      { name: 'Nightstand', type: 'nightstand', width: 50, depth: 40, height: 60, price: 129, color: '#C4A574', material: 'Oak Wood' },
      { name: 'Round Table', type: 'round-table', width: 120, depth: 120, height: 75, price: 499, color: '#C4A574', material: 'Oak Wood' },
      { name: 'Console Table', type: 'console-table', width: 120, depth: 35, height: 80, price: 279, color: '#4E342E', material: 'Dark Oak' },
      { name: 'Side Table', type: 'side-table', width: 45, depth: 45, height: 55, price: 99, color: '#8B4513', material: 'Mahogany Wood' },
    ]
  },
  {
    category: 'Storage',
    items: [
      { name: 'Bookshelf', type: 'bookshelf', width: 100, depth: 30, height: 200, price: 279, color: '#8B4513', material: 'Mahogany Wood' },
      { name: 'Wardrobe', type: 'wardrobe', width: 150, depth: 60, height: 220, price: 699, color: '#4E342E', material: 'Dark Oak' },
      { name: 'Cabinet', type: 'cabinet', width: 120, depth: 40, height: 80, price: 249, color: '#5D4E37', material: 'Walnut Wood' },
      { name: 'TV Stand', type: 'tv-stand', width: 180, depth: 45, height: 50, price: 329, color: '#5D4E37', material: 'Walnut Wood' },
      { name: 'Dresser', type: 'dresser', width: 140, depth: 50, height: 85, price: 549, color: '#C4A574', material: 'Oak Wood' },
      { name: 'Sideboard', type: 'sideboard', width: 180, depth: 45, height: 80, price: 599, color: '#4E342E', material: 'Dark Oak' },
    ]
  },
  {
    category: 'Beds',
    items: [
      { name: 'Single Bed', type: 'bed-single', width: 100, depth: 200, height: 50, price: 399, color: '#D4C5B9', material: 'Fabric Beige' },
      { name: 'Double Bed', type: 'bed-double', width: 160, depth: 200, height: 50, price: 599, color: '#A9A9A9', material: 'Fabric Gray' },
      { name: 'King Bed', type: 'bed-king', width: 180, depth: 200, height: 50, price: 799, color: '#4A5568', material: 'Fabric Blue' },
      { name: 'Bunk Bed', type: 'bunk-bed', width: 100, depth: 200, height: 170, price: 699, color: '#C4A574', material: 'Oak Wood' },
    ]
  },
  {
    category: 'Decor',
    items: [
      { name: 'Rug', type: 'rug', width: 200, depth: 140, height: 2, price: 149, color: '#B55239', material: 'Fabric Terracotta' },
      { name: 'Floor Lamp', type: 'floor-lamp', width: 40, depth: 40, height: 170, price: 129, color: '#CD7F32', material: 'Bronze' },
      { name: 'Plant', type: 'plant', width: 40, depth: 40, height: 90, price: 59, color: '#B55239', material: 'Fabric Terracotta' },
    ]
  }
];

export const MATERIALS = [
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

export const ROOM_PRESETS = [
  { name: 'Small Room', width: 300, height: 300, height3D: 250 },
  { name: 'Medium Room', width: 500, height: 400, height3D: 270 },
  { name: 'Large Room', width: 700, height: 500, height3D: 300 },
  { name: 'Living Room', width: 600, height: 450, height3D: 280 },
  { name: 'Bedroom', width: 400, height: 400, height3D: 270 },
];
