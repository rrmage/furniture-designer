import type { CustomTextureEntry, Point2D, Room, RoomBounds } from '../../types/domain';
import type { ResolvedRoomSurface } from '../../utils/palettes';
import type { SnapGuideKind } from '../../utils/snapping';

export const SVG_FONT = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
export const RULER_COLOR = '#0d6efd';
export const GAP_COLOR = '#d9480f';
export const OVERLAP_COLOR = '#dc3545';

export const SNAP_GUIDE_COLORS: Record<SnapGuideKind, string> = {
  wall: '#059669',
  flush: '#0891b2',
  edge: '#2563eb',
  center: '#7c3aed',
};

export const MIN_ZOOM_2D = 0.5;
export const MAX_ZOOM_2D = 6;

export function getContrastColor(hex: string | undefined): string {
  if (typeof hex !== 'string' || !/^#[0-9a-f]{6}$/i.test(hex)) return '#ffffff';
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b > 160 ? '#212529' : '#ffffff';
}

export const estimateLabelWidth = (text: string): number => Math.max(38, text.length * 6.8 + 14);

export const getLabelScale = (bounds: RoomBounds): number =>
  Math.max(0.45, Math.max(bounds.width, bounds.depth) / 600);

export interface MeasurementGraphicData {
  type: 'ruler' | 'furniture';
  a: Point2D;
  b: Point2D;
  distance: number;
  overlap: boolean;
}

export interface RulerDraft {
  start: Point2D;
  end: Point2D;
  snapActive: boolean;
}

export interface RoomVisual2D {
  room: Room;
  surface: ResolvedRoomSurface;
  customFloorEntry: CustomTextureEntry | null;
  builtInFloorDataUrl: string | null;
  floor2D: string;
  floor2DIsDark: boolean;
  wallBorderColor: string;
}

export interface Viewport2DState {
  zoom: number;
  panX: number;
  panY: number;
}
