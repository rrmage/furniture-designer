import { type DragEvent, Suspense, lazy, useMemo, useRef, useState } from 'react';
import {
  Box,
  DraftingCompass,
  FileImage,
  Glasses,
  Grid3X3,
  Home,
  Loader2,
  Moon,
  Move,
  Pencil,
  Ruler,
  Sparkles,
  Sun,
} from 'lucide-react';
import { useStore } from '../store/useStore';
import Room2D from './Room2D';
import CollisionWarning from './CollisionWarning';
import LightingPopover from './LightingPopover';
import UnderlayControls from './UnderlayControls';
import { StudioButton } from './ui/StudioPrimitives';
import { findDragCollisions } from '../utils/collisions';
import { findNearestWallAnchor } from '../utils/architecture';
import { getActiveRoom, getRoomsBounds } from '../utils/rooms';
import { resolveRoomPalette } from '../utils/palettes';
import type { FurnitureItem, OpeningKind } from '../types/domain';

const Scene3D = lazy(() => import('./Scene3D'));
const RoomEditor = lazy(() => import('./RoomEditor'));
const ARVRModal = lazy(() => import('./ARVRModal'));

function Scene3DFallback() {
  return (
    <div
      className="flex h-full w-full flex-col items-center justify-center gap-2.5 bg-slate-100 text-slate-500"
      role="status"
      aria-live="polite"
    >
      <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
      <span className="text-xs font-medium tracking-tight">Loading 3D workspace…</span>
    </div>
  );
}

function Editor() {
  const {
    viewMode,
    setViewMode,
    rooms,
    activeRoomId,
    setActiveRoom,
    furniture,
    openings,
    getTotalPrice,
    renderMode,
    setRenderMode,
    editMode,
    setEditMode,
    addFurniture,
    addOpening,
    addOpeningToActiveRoom,
    measureMode,
    setMeasureMode,
    draggingIds,
    lightingMode,
    setLightingMode,
    shadowsEnabled,
    setShadowsEnabled,
    snapToGrid,
    setSnapToGrid,
    gridSize,
    showDimensions,
    setShowDimensions,
    walkthroughMode,
    setWalkthroughMode,
    eyeHeight,
    setEyeHeight,
    roomPaletteId,
    customWallColor,
    customFloorColor,
    underlay,
    underlayPanelOpen,
    setUnderlayPanelOpen,
  } = useStore();

  const totalPrice = getTotalPrice();
  const canvasRef = useRef<HTMLDivElement>(null);
  const [showRoomEditor, setShowRoomEditor] = useState(false);
  const [showARVR, setShowARVR] = useState(false);
  const [arvrBusy, setArvrBusy] = useState<'' | 'vr' | 'ar' | 'glb' | 'usdz'>('');
  const [arvrError, setArvrError] = useState('');
  const [xrActive, setXrActive] = useState(false);

  const bounds = useMemo(() => getRoomsBounds(rooms), [rooms]);
  const activeRoom = getActiveRoom(rooms, activeRoomId) || rooms[0];
  const palette = useMemo(
    () => resolveRoomPalette({
      paletteId: roomPaletteId,
      customWallColor,
      customFloorColor,
      lightingMode,
    }),
    [roomPaletteId, customWallColor, customFloorColor, lightingMode]
  );

  const collisions = useMemo(
    () => findDragCollisions(furniture, draggingIds),
    [furniture, draggingIds]
  );

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();

    const data = e.dataTransfer.getData('application/json');
    if (!data) return;

    try {
      const draggedItem = JSON.parse(data) as Partial<FurnitureItem> & {
        isOpening?: boolean;
        kind?: OpeningKind;
      };

      let pos: { x: number; y: number } | null = null;
      if (viewMode === '3d') {
        if (typeof window.__screenToFloor === 'function') {
          pos = window.__screenToFloor(e.clientX, e.clientY);
        }
        if (!pos && activeRoom) {
          pos = { x: activeRoom.x + activeRoom.width / 2, y: activeRoom.y + activeRoom.depth / 2 };
        }
      }
      if (!pos && canvasRef.current) {
        const rect = canvasRef.current.getBoundingClientRect();
        pos = {
          x: bounds.minX + ((e.clientX - rect.left) / rect.width) * bounds.width,
          y: bounds.minY + ((e.clientY - rect.top) / rect.height) * bounds.depth,
        };
      }
      if (!pos) return;

      if (draggedItem.isOpening) {
        const openingWidth = Number(draggedItem.width) || 90;
        const anchor = findNearestWallAnchor(pos.x, pos.y, rooms, furniture, openingWidth);
        if (anchor) {
          let snappedOffset = anchor.offset;
          if (snapToGrid && gridSize > 0) {
            snappedOffset = Math.round(snappedOffset / gridSize) * gridSize;
          }
          addOpening({
            ...draggedItem,
            kind: draggedItem.kind || (draggedItem.type as OpeningKind),
            hostType: anchor.hostType,
            roomId: anchor.hostType === 'room' ? (anchor.roomId ?? null) : null,
            wall: anchor.hostType === 'room' ? (anchor.wall ?? null) : null,
            partitionId: anchor.hostType === 'partition' ? (anchor.partitionId ?? null) : null,
            offset: snappedOffset,
          });
        } else {
          addOpeningToActiveRoom({
            ...draggedItem,
            kind: draggedItem.kind || (draggedItem.type as OpeningKind),
          });
        }
        return;
      }

      const itemW = Number(draggedItem.width) || 60;
      const itemD = Number(draggedItem.depth) || 60;
      let targetX = pos.x - itemW / 2;
      let targetY = pos.y - itemD / 2;
      if (snapToGrid && gridSize > 0) {
        targetX = Math.round(targetX / gridSize) * gridSize;
        targetY = Math.round(targetY / gridSize) * gridSize;
      }

      addFurniture({
        ...draggedItem,
        x: targetX,
        y: targetY,
        rotation: { x: 0, y: 0, z: 0 },
      });
    } catch (err) {
      console.error('❌ Failed to parse dropped item:', err);
    }
  };

  const span = Math.max(bounds.width, bounds.depth, bounds.height);

  return (
    <div className="flex min-w-0 flex-1 flex-col bg-slate-100">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-3 py-2">
        <button
          type="button"
          onClick={() => setShowRoomEditor(true)}
          title="Edit rooms, dimensions and presets"
          aria-label="Edit rooms, dimensions and presets"
          className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-800 transition-colors hover:border-slate-300 hover:bg-slate-100 whitespace-nowrap shrink-0"
        >
          <Home className="h-3.5 w-3.5 text-slate-500" />
          <span className="truncate max-w-[280px]">
            {activeRoom?.name || 'Room'}:{' '}
            <span className="font-mono tabular-nums text-slate-600">
              {activeRoom?.width}×{activeRoom?.depth}×{activeRoom?.height} cm
            </span>
            {rooms.length > 1 && (
              <span className="text-slate-400"> · {rooms.length} rooms</span>
            )}
          </span>
          <Pencil className="h-3 w-3 text-slate-400" />
        </button>

        <div className="ml-auto flex items-center gap-3 text-[11px] text-slate-500 tabular-nums whitespace-nowrap shrink-0">
          <span>
            Items <strong className="font-mono font-semibold text-slate-800">{furniture.length + openings.length}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-200">|</span>
          <span>
            Total <strong className="font-mono font-semibold text-slate-900">${totalPrice.toFixed(2)}</strong>
          </span>
        </div>

        <span className="h-4 w-px bg-slate-200 hidden xl:block" aria-hidden="true" />

        <div className="flex flex-wrap items-center gap-1">
          <div className="inline-flex items-center rounded-md border border-slate-200 bg-slate-100 p-0.5" role="group" aria-label="Render mode">
            <button
              type="button"
              onClick={() => setRenderMode('schematic')}
              aria-pressed={renderMode === 'schematic'}
              title="Clean architectural CAD view"
              className={`inline-flex h-6 items-center gap-1 rounded px-2 text-[11px] font-medium whitespace-nowrap transition-colors ${
                renderMode === 'schematic'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <DraftingCompass className="h-3 w-3" />
              <span>Schematic</span>
            </button>
            <button
              type="button"
              onClick={() => setRenderMode('realistic')}
              aria-pressed={renderMode === 'realistic'}
              title="PBR materials, bump maps, and studio reflections"
              className={`inline-flex h-6 items-center gap-1 rounded px-2 text-[11px] font-medium whitespace-nowrap transition-colors ${
                renderMode === 'realistic'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sparkles className="h-3 w-3" />
              <span>Realistic</span>
            </button>
          </div>

          <StudioButton
            active={editMode}
            onClick={() => setEditMode(!editMode)}
            title={editMode ? 'Drag items to move them' : 'Enable to drag and group items'}
          >
            <Move className="h-3.5 w-3.5" />
            <span>{editMode ? 'Edit' : 'View'}</span>
          </StudioButton>

          <StudioButton
            active={measureMode}
            onClick={() => setMeasureMode(!measureMode)}
            title="Ruler and distance tools"
          >
            <Ruler className="h-3.5 w-3.5" />
            <span>Measure</span>
          </StudioButton>

          <StudioButton
            active={lightingMode === 'evening'}
            onClick={() => setLightingMode(lightingMode === 'day' ? 'evening' : 'day')}
            aria-pressed={lightingMode === 'evening'}
            title={lightingMode === 'day' ? 'Switch to evening lighting' : 'Switch to daylight'}
          >
            {lightingMode === 'day' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            <span>{lightingMode === 'day' ? 'Day' : 'Evening'}</span>
          </StudioButton>

          <StudioButton
            active={shadowsEnabled}
            onClick={() => setShadowsEnabled(!shadowsEnabled)}
            aria-pressed={shadowsEnabled}
            title={shadowsEnabled ? 'Turn shadows off' : 'Turn shadows on'}
          >
            <span>{shadowsEnabled ? 'Shadows' : 'No shadows'}</span>
          </StudioButton>

          <LightingPopover />

          <StudioButton
            active={snapToGrid}
            onClick={() => setSnapToGrid(!snapToGrid)}
            aria-pressed={snapToGrid}
            title={snapToGrid ? `Snap to grid enabled (${gridSize} cm)` : `Enable snap to grid (${gridSize} cm)`}
          >
            <Grid3X3 className="h-3.5 w-3.5" />
            <span>{snapToGrid ? `${gridSize}cm` : 'Snap'}</span>
          </StudioButton>

          <StudioButton
            active={showDimensions}
            onClick={() => setShowDimensions(!showDimensions)}
            aria-pressed={showDimensions}
            title={showDimensions ? 'Hide live dimension labels' : 'Show live dimension labels'}
          >
            <Box className="h-3.5 w-3.5" />
            <span>Dims</span>
          </StudioButton>

          <StudioButton
            active={underlayPanelOpen || Boolean(underlay?.visible)}
            onClick={() => {
              if (!underlayPanelOpen && viewMode === '3d') {
                setViewMode('2d');
              }
              setUnderlayPanelOpen(!underlayPanelOpen);
            }}
            title="Upload PNG or BTI PDF floorplan underlay, calibrate scale, and trace rooms"
          >
            <FileImage className="h-3.5 w-3.5" />
            <span>Plan</span>
          </StudioButton>

          <StudioButton
            variant={walkthroughMode || xrActive ? 'accent' : 'secondary'}
            onClick={() => {
              if (viewMode === '2d') setViewMode('3d');
              setArvrError('');
              setShowARVR(true);
            }}
            title="Walkthrough, WebXR VR/AR, or export 1:1 USDZ/GLB"
          >
            <Glasses className="h-3.5 w-3.5" />
            <span>AR / VR</span>
          </StudioButton>
        </div>
      </div>

      <div
        className="canvas-container"
        id="canvas-container"
        ref={canvasRef}
        role="region"
        aria-label="Floor plan canvas"
        onDragOver={handleDragOver}
        onDrop={handleDrop}
      >
        {viewMode === '2d' ? (
          <Room2D />
        ) : (
          <Suspense fallback={<Scene3DFallback />}>
            <Scene3D
              bounds={bounds}
              span={span}
              palette={palette}
              collidingIds={collisions.collidingIds}
              xrActive={xrActive}
              onXRStateChange={setXrActive}
            />
          </Suspense>
        )}

        {viewMode === '2d' && underlayPanelOpen && <UnderlayControls />}

        {walkthroughMode && viewMode === '3d' && (
          <>
            <div className="pointer-events-none absolute left-1/2 top-3 z-20 -translate-x-1/2 rounded-full border border-white/15 bg-slate-950/70 px-3.5 py-1.5 text-[11px] text-slate-100 shadow-lg backdrop-blur-md whitespace-nowrap">
              First-Person Walkthrough · Drag to look · <strong className="font-semibold">WASD / Arrows</strong> move · <strong className="font-semibold">Q / E</strong> height · <strong className="font-semibold">Esc</strong> exit
            </div>
            <div
              className="pointer-events-none absolute left-1/2 top-1/2 z-20 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/80 shadow-[0_0_0_1px_rgba(0,0,0,0.45)]"
              aria-hidden="true"
            />
            <div
              role="toolbar"
              aria-label="Walkthrough controls"
              className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-xl border border-white/15 bg-slate-950/75 p-1.5 shadow-xl backdrop-blur-md"
            >
              <button
                type="button"
                onClick={() => setEyeHeight(120)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                  eyeHeight <= 135 ? 'bg-white text-slate-900' : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                Seated
              </button>
              <button
                type="button"
                onClick={() => setEyeHeight(165)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                  eyeHeight > 135 ? 'bg-white text-slate-900' : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                Standing ({Math.round(eyeHeight)} cm)
              </button>
              <span className="h-4 w-px bg-white/20" aria-hidden="true" />
              <button
                type="button"
                onClick={() => setLightingMode(lightingMode === 'day' ? 'evening' : 'day')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                  lightingMode === 'evening' ? 'bg-amber-400 text-slate-950' : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                {lightingMode === 'day' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                <span>{lightingMode === 'day' ? 'Day' : 'Evening'}</span>
              </button>
              {rooms.length > 1 && (
                <>
                  <span className="h-4 w-px bg-white/20" aria-hidden="true" />
                  {rooms.map((room) => (
                    <button
                      key={`jump-${room.id}`}
                      type="button"
                      onClick={() => setActiveRoom(room.id)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                        room.id === activeRoomId ? 'bg-blue-600 text-white' : 'text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      {room.name}
                    </button>
                  ))}
                </>
              )}
              <span className="h-4 w-px bg-white/20" aria-hidden="true" />
              <button
                type="button"
                onClick={() => setWalkthroughMode(false)}
                className="rounded-lg bg-red-600 px-3 py-1 text-xs font-medium text-white hover:bg-red-700 whitespace-nowrap transition-colors"
              >
                Exit
              </button>
            </div>
          </>
        )}

        <CollisionWarning collisions={collisions} />
      </div>

      <Suspense fallback={null}>
        {showRoomEditor && (
          <RoomEditor show={showRoomEditor} onHide={() => setShowRoomEditor(false)} />
        )}

        {showARVR && (
          <ARVRModal
            show={showARVR}
            onHide={() => setShowARVR(false)}
            busyAction={arvrBusy}
            error={arvrError}
            onEnterWalkthrough={() => {
              setShowARVR(false);
              setWalkthroughMode(true);
            }}
            onEnterXR={async (mode) => {
              setArvrError('');
              setArvrBusy(mode === 'immersive-ar' ? 'ar' : 'vr');
              try {
                if (typeof window.__startXRSession !== 'function') {
                  throw new Error('3D view is still loading. Please try again in a moment.');
                }
                await window.__startXRSession(mode);
                setShowARVR(false);
              } catch (err) {
                setArvrError(err instanceof Error ? err.message : 'Could not start XR session.');
              } finally {
                setArvrBusy('');
              }
            }}
            onExportGLB={async () => {
              setArvrError('');
              setArvrBusy('glb');
              try {
                if (typeof window.__exportRoomGLB !== 'function') {
                  throw new Error('3D view is still loading. Please try again in a moment.');
                }
                await window.__exportRoomGLB();
              } catch (err) {
                setArvrError(err instanceof Error ? err.message : 'Could not export .GLB model.');
              } finally {
                setArvrBusy('');
              }
            }}
            onExportUSDZ={async () => {
              setArvrError('');
              setArvrBusy('usdz');
              try {
                if (typeof window.__exportRoomUSDZ !== 'function') {
                  throw new Error('3D view is still loading. Please try again in a moment.');
                }
                await window.__exportRoomUSDZ();
              } catch (err) {
                setArvrError(err instanceof Error ? err.message : 'Could not export .USDZ model.');
              } finally {
                setArvrBusy('');
              }
            }}
          />
        )}
      </Suspense>
    </div>
  );
}

export default Editor;
