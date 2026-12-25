# 🏠 Furniture Designer Application

A web-based furniture design and room planning application built with React, Three.js, and React Three Fiber.

## Features

- **2D/3D View Switching** - Toggle between 2D floor plan and 3D visualization
- **Drag-and-Drop Furniture** - Easy placement from catalog (works in both 2D and 3D)
- **Furniture Catalog** - Pre-defined furniture items (sofas, tables, beds, storage), each shown with a small SVG pictogram tinted with its colour
- **Collapsible side panels** - Hide/show the furniture catalog and the properties panel; the choice is remembered between visits
- **Customization** - Adjust dimensions, 3-axis rotation, colors, and 26 materials with procedural textures
- **Schematic / Realistic 3D modes** - Pick the level of detail for 3D models
- **Edit Mode** - Drag items directly in 3D (and in 2D at any time)
- **Grouping** - Multi-select with Shift/Ctrl+click and move grouped items together
- **Collision warnings** - While dragging, items that overlap other furniture are highlighted in red, the overlapping area is shown on the 2D plan and a warning banner names what is in the way
- **Primitives** - Cube, cylinder, sphere, cone, torus and plane for custom builds
- **Price tracking** - Per-item price with a live total in the toolbar
- **Measurement tools** - Ruler with snapping and live edge-to-edge gaps between furniture (with overlap detection)
- **Multiple rooms & layout editor** - Add rooms to the right, left, above or below the existing layout, edit each room separately (name, presets, width, depth, ceiling height) and remove rooms you no longer need
- **Undo/Redo & edit history** - Step through edits with toolbar buttons or shortcuts, and revert or remove individual edits without losing the rest
- **Auto-save** - The current project (rooms, furniture, measurements and edit history) is saved in the browser's localStorage
- **Export Options** - Save as PNG image or JSON project file
- **Import Projects** - Load previously saved designs from a file or pasted JSON
- **Real-time Preview** - See changes instantly in both 2D and 3D views

## Tech Stack

- **React 18** - UI framework
- **Vite** - Build tool and dev server
- **Bootstrap 5** - Styling and components
- **Three.js** - 3D graphics
- **React Three Fiber** - React renderer for Three.js
- **Zustand** - State management (with `persist` middleware for auto-save)
- **Canvas / SVG APIs** - PNG export (WebGL canvas for 3D, SVG rasterisation for 2D)

## Installation

### Prerequisites

- Node.js 16+ and npm

### Steps

1. Open terminal in the `furniture-designer` folder:
   ```bash
   cd furniture-designer
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start development server:
   ```bash
   npm run dev
   ```

4. Open browser at `http://localhost:3000`

## Usage

### Adding Furniture
1. Browse the furniture catalog in the left sidebar
2. Either **drag** an item onto the canvas and drop it where you want it, or **click** the item (or press Enter/Space on it) to add it to the active room
3. Clicked items are placed at the room centre, or at the nearest free spot next to it if the centre is occupied; in 3D view a drop above the horizon also falls back to the active room centre

### Editing Furniture
1. Click on any furniture item to select it
2. Use the right panel to modify:
   - Position (X, Y coordinates)
   - Dimensions (width, depth, height)
   - Rotation (0-360 degrees)
   - Material/Color

### Views
- **2D View** - Top-down floor plan with grid; drag items to move them
- **3D View** - Interactive 3D visualization with orbit controls
- **Edit Mode** - Toggle in the toolbar to drag furniture in 3D; orbit/zoom is paused while editing. Grab the furniture itself (seat, back, tabletop) — clicking the bare floor under an item only selects the room

### Grouping
1. Turn on **Edit Mode**
2. Select an item, then Shift/Ctrl+click more items
3. Click **Group Selected** in the properties panel
4. Dragging any member moves the whole group; use **Ungroup** to split it

### Collision Warnings
While you drag furniture in **2D View**, or in **3D View** with **Edit Mode** enabled, the planner checks the dragged item against all other items in real time.

- **Red highlighting** — the dragged item and every item it intersects are outlined and tinted red (a red wireframe box and floor pad in 3D). On the 2D plan the exact overlapping area is shaded red.
- **Warning banner** — a red banner over the canvas names the overlapped items, e.g. **⚠️ Overlap with Dining Table, Chair — move apart to clear** (extra names are collapsed into “+N more”).
- **Rotated footprints** — overlap is computed from each item's true rotated floor footprint, not an axis-aligned box. Items that only touch along an edge are not treated as overlapping.
- **Groups** — dragging a group compares its members with stationary furniture only; items inside the dragged group are not checked against each other.
- **Flat floor items** — rugs and flat **Plane** primitives are ignored so furniture can stand on a rug without a warning.
- **Advisory only** — warnings never block the drag or change placement. They are shown live while dragging and disappear when the items are moved apart or the mouse is released.

### Rooms & Layout
Click the room summary chip in the toolbar (e.g. **🏠 Medium Room: 500 × 400 × 270 cm ✏️**) to open **Rooms & Layout**. With more than one room the chip also shows the room count and overall layout size (e.g. **· 3 rooms · layout 1200 × 700 cm**).

- **Adding rooms** — pick a size in **Add a room** (*Same as active room* or any preset) and a direction (**Right**, **Left**, **Below** or **Above**); the new room is attached flush to the edge of the whole layout, becomes the active room, and opens into its neighbours (shared walls are not drawn in 3D). The active room is the room new catalog items and primitives are placed into; in 2D view click any room floor to make it active.
- **Room list** — the modal shows every room with its size, floor area, position and an **Active** badge. Click a room to edit it; the 🗑️ button removes it (at least one room always remains).
- **Presets** — Small Room (300 × 300 × 250), Medium Room (500 × 400 × 270), Large Room (700 × 500 × 300), Living Room (600 × 450 × 280), Bedroom (400 × 400 × 270). Presets are stored in `ROOM_PRESETS` in `src/utils/catalog.js`.
- **Custom dimensions** — Width (X) and Depth (Y) accept 100–1500 cm, ceiling height accepts 150–600 cm. Dimensions are rounded to whole centimetres; if they exactly match a preset, the preset is highlighted, otherwise the room is named **Custom Room** (duplicate names get a numeric suffix).
- **Live preview** — the dialog shows the resulting room name, floor area, volume and layout totals, and validates each field before **Apply** is enabled.
- **Growing a room** — rooms are kept non-overlapping: when a room is enlarged, neighbouring rooms that would be overlapped are pushed away and the dialog warns how many rooms will be shifted. Furniture and rulers inside shifted rooms move together with them.
- **Shrinking a room** — items outside the room layout are moved inside automatically; the dialog warns how many items will be moved and whether any item is too large to fit completely. Ruler annotations are clamped to the layout (rulers that collapse to a point are removed); furniture gap measurements recalculate automatically.
- **Removing a room** — furniture whose centre lies inside the removed room and rulers inside it are removed as well (gaps that referenced removed items disappear); items straddling the removed room are moved into the remaining layout.
- **Apply / Reset / Cancel** — **Apply** updates the 2D plan and 3D scene (camera, walls, floors and grids) immediately; **Reset** restores the currently applied values; **Cancel** discards changes.
- Rooms are saved with the project, included in JSON export (`rooms` array, plus a legacy `room` block mirroring the active room) and restored on import. Older single-room projects (`roomName`, `roomWidth`, `roomHeight`, `roomHeight3D`) are converted automatically into one room at `(0, 0)`; rooms without a name get the matching preset name.

### Measuring
Click **📏 Measure** in the toolbar — it switches to the 2D floor plan (measuring is 2D-only) and replaces the properties panel with the measurements list.

- **Ruler** — drag on empty floor to draw a measured line. Endpoints snap to furniture corners, edge midpoints and centers, plus the corners of every room; otherwise they round to 1 cm. Hold **Shift** while dragging to lock the line to 45° steps. Ruler endpoints are kept on the room layout (including across adjacent rooms).
- **Furniture gap** — click one item, then another. The tool draws the shortest distance between their rotated footprints (edge to edge). If the footprints intersect, the gap turns red and reads **Overlap**. Click the same item again or press **Esc** to cancel the pending pick.
- **Live updates** — furniture gaps are stored as item references, so they recalculate automatically when items are moved, rotated or resized. Ruler lines stay fixed.
- **Managing measurements** — the right panel lists every measurement with its value (plus Δx/Δy for rulers); remove them individually or use **Clear All Measurements**. Measurements stay visible on the 2D plan after leaving measure mode and are included in image export and JSON export/import.

Removing an item automatically removes gaps that referenced it. **Clear** removes all furniture and furniture gaps but keeps ruler annotations.

### Undo/Redo & Edit History
Every change — adding or removing furniture, moving or dragging items, resizing/rotating/styling, grouping, measurements, adding/removing/resizing rooms and importing — is recorded as a separate edit.

- **Undo / Redo** — use the **↶ Undo** / **↷ Redo** buttons in the navbar or **Ctrl+Z** / **Ctrl+Y** (**Ctrl+Shift+Z** also redoes). Shortcuts are ignored while typing in an input, while a dialog is open, or during a drag.
- **History panel** — click **🕘 History** to see edits newest first with a status badge: **Active**, **Undone**, **Reverted**, or **No effect** (an edit whose effect is currently overridden or impossible, e.g. resizing an item whose "add" was reverted — hover the badge for the reason).
- **Revert just one edit** — press **↩ Revert** on any active row. Only that edit is undone; all other edits stay. Later edits that depend on it are kept in the list but marked **No effect**, and the panel tells you how many were affected. Press **↪ Restore** to apply it again.
- **Remove an entry** — press **×** to delete it. For an active edit this reverts only that edit and drops it from history; undone/reverted entries are simply discarded.
- **Clear History** — forgets all undo/redo steps while keeping the project exactly as it is; the current state becomes the new starting point.
- **Grouping of quick changes** — typing in the same field, repeated rotation clicks or dragging an item produces a single edit instead of one per keystroke or mouse move. Dragging items in 2D or 3D records one "Moved …" entry when you release.
- **Persistence** — the edit history is stored with the project in localStorage (up to 60 recent edits; older ones are folded into the starting state). It is **not** included in JSON export, and importing a project becomes a single undoable "Imported project" edit.

### Export/Import
- **Export Image** - Download current design as PNG (measurements included in 2D)
- **Export JSON** - Save project data for later editing (`version: 2` with the `rooms` array, a legacy `room` block mirroring the active room, `furniture` and `measurements`; edit history is not exported)
- **Import JSON** - Load a previously saved project (older files with a single `room` block and/or without measurements are accepted and converted to a one-room layout); it is added to history as one undoable edit

## Project Structure

```
furniture-designer/
├── src/
│   ├── components/
│   │   ├── Sidebar.jsx        # Furniture catalog (pictograms, click/drag to add)
│   │   ├── FurnitureIcon.jsx  # Inline-SVG pictograms for catalog items & properties
│   │   ├── PanelRail.jsx      # Narrow strip used to bring a hidden panel back
│   │   ├── Editor.jsx         # Toolbar, 3D rooms/walls, camera framing and drag controller
│   │   ├── Room2D.jsx         # 2D floor plan (all rooms), drag & drop, measurement overlay
│   │   ├── Furniture3D.jsx    # 3D furniture models
│   │   ├── PropertiesPanel.jsx # Item properties
│   │   ├── MeasurePanel.jsx   # Measurements list (shown in Measure mode)
│   │   ├── RoomEditor.jsx     # Rooms & Layout modal (room list, add/edit/remove)
│   │   ├── HistoryPanel.jsx   # Edit history modal (selective revert/restore/delete)
│   │   └── CollisionWarning.jsx # Live overlap banner shown while dragging
│   ├── store/
│   │   └── useStore.js        # State management, persistence, history recording, room actions
│   ├── utils/
│   │   ├── catalog.js         # Furniture, materials & room presets data
│   │   ├── primitives.js      # Primitives & textures data
│   │   ├── textures.js        # Procedural canvas texture generator
│   │   ├── measure.js         # Ruler snapping, gap geometry, formatting
│   │   ├── rooms.js           # Multi-room geometry: layout bounds, overlap push, placement, clamping
│   │   ├── rotation.js        # Rotation normalization & footprint helpers
│   │   ├── document.js        # Document snapshots and room add/remove/resize helpers
│   │   ├── history.js         # History entries: apply, replay, trim, undo/redo lookup
│   │   └── collisions.js      # Drag collision detection & overlap polygons
│   ├── App.jsx                # Navbar, export/import modals, shortcuts, layout
│   ├── main.jsx               # Entry point
│   └── index.css              # Global styles
├── index.html
├── package.json
└── vite.config.js
```

## Furniture Catalog

### Seating
- Sofa, Armchair, Chair, Stool, Corner Sofa, Bench, Pouf

### Tables
- Dining Table, Coffee Table, Desk, Nightstand, Round Table, Console Table, Side Table

### Storage
- Bookshelf, Wardrobe, Cabinet, TV Stand, Dresser, Sideboard

### Beds
- Single Bed, Double Bed, King Bed, Bunk Bed

### Decor
- Rug, Floor Lamp, Plant

## Materials

Choose from 26 preset materials. Every material uses a procedural texture map
generated at runtime on a canvas and tinted with the material color, so no image
files are needed:

- **Wood** (grain + knots): Oak Wood, Walnut Wood, Mahogany Wood, Pine Wood, Dark Oak
- **Metal** (brushed / polished / speckled): Brushed Steel, Polished Chrome, Bronze, Gold
- **Fabric** (woven threads): Fabric Beige, Fabric Gray, Fabric Blue, Fabric Oat, Fabric Green, Fabric Terracotta, Velvet Blue
- **Leather** (pebbled grain + creases): Leather Brown, Leather Black, Leather Red
- **Plastic** (smooth): Plastic White, Plastic Black
- **Glass** (reflective bands): Glass Clear, Glass Smoked
- **Stone** (veins / speckles / mottling): Marble White, Granite, Concrete

Texture presets live in `src/utils/primitives.js`; the canvas pattern painters and
caching are in `src/utils/textures.js`.

## Building for Production

```bash
npm run build
```

Output will be in the `dist/` folder.

## License

MIT License - Feel free to use this project for personal or commercial purposes.

## Future Enhancements

- [x] Multi-select and grouping
- [x] Schematic and realistic 3D render modes
- [x] Custom primitives
- [x] Cost estimation (per-item price + total)
- [x] Auto-save to localStorage
- [x] Expanded furniture catalog (+12 models, Decor category)
- [x] Procedural texture patterns for realistic materials
- [x] Measurement tools (ruler with snapping, live furniture gaps, overlap detection)
- [x] Room editor, dimension presets and resize warnings
- [x] Undo/Redo history with selective revert/restore of individual edits
- [x] Collision warnings while dragging
- [x] Multi-room support (adjacent rooms with shared walls, layout editor)
- [ ] AR/VR viewing
- [ ] Collaboration features
