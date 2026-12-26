import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FurnitureItem, Room } from '../../types/domain';
import {
  exportLayoutPDF,
  formatAreaM2,
  isSupportedByLiberationSans,
  normalizeDisplayYaw,
  sanitizePdfFilename,
} from '../exportLayout';

const mockPdfState = vi.hoisted(() => ({
  savedNames: [] as string[],
  textCalls: [] as string[],
  pagesCreated: 1,
}));

vi.mock('jspdf', () => {
  class MockJsPDF {
    internal = {
      pageSize: {
        getWidth: () => 297,
        getHeight: () => 210,
      },
    };
    setFillColor = vi.fn();
    setDrawColor = vi.fn();
    setTextColor = vi.fn();
    setFont = vi.fn();
    setFontSize = vi.fn();
    rect = vi.fn();
    roundedRect = vi.fn();
    line = vi.fn();
    text = vi.fn((str: string) => {
      mockPdfState.textCalls.push(String(str));
    });
    addImage = vi.fn();
    addFileToVFS = vi.fn();
    addFont = vi.fn();
    getTextWidth = (s: string) => s.length * 1.8;
    addPage = () => {
      mockPdfState.pagesCreated += 1;
    };
    getNumberOfPages = () => mockPdfState.pagesCreated;
    setPage = vi.fn();
    save = vi.fn((name: string) => {
      mockPdfState.savedNames.push(name);
    });
  }
  return { jsPDF: MockJsPDF };
});

const makeRoom = (): Room => ({
  id: 'room-1',
  name: 'Гостиная',
  x: 0,
  y: 0,
  width: 500,
  depth: 400,
  height: 270,
});

const makeItem = (id: number, name: string, yaw = 0): FurnitureItem => ({
  id,
  name,
  type: 'cabinet',
  width: 120,
  depth: 60,
  height: 90,
  color: '#ffffff',
  x: (id % 3) * 140,
  y: Math.floor(id / 3) * 90,
  rotation: { x: 0, y: yaw, z: 0 },
  price: 420,
});

describe('exportLayout helpers and PDF generation', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    mockPdfState.savedNames = [];
    mockPdfState.textCalls = [];
    mockPdfState.pagesCreated = 1;
  });

  it('normalizes display yaw angles and formats area and Unicode filenames', () => {
    expect(normalizeDisplayYaw({ x: 0, y: -270, z: 0 })).toBe(90);
    expect(normalizeDisplayYaw({ x: 0, y: 360, z: 0 })).toBe(0);
    expect(normalizeDisplayYaw({ x: 0, y: -90, z: 0 })).toBe(-90);
    expect(normalizeDisplayYaw({ x: 0, y: -180, z: 0 })).toBe(180);

    expect(formatAreaM2({ width: 500, depth: 400 })).toBe('20.00');
    expect(sanitizePdfFilename('Гостиная и кухня')).toBe('гостиная-и-кухня.pdf');
    expect(sanitizePdfFilename('Планування кімнати (2026)')).toBe('планування-кімнати-2026.pdf');
    expect(sanitizePdfFilename('   ')).toBe('furniture-design-layout.pdf');
  });

  it('routes Latin, Cyrillic, and Ukrainian characters to LiberationSans TTF and CJK to fallback', () => {
    expect(isSupportedByLiberationSans('Перегородка · Шкаф-купе 120 × 60 см 20.00 m² 90°')).toBe(true);
    expect(isSupportedByLiberationSans('Міжкімнатні двері · ІїЄєҐґ')).toBe(true);
    expect(isSupportedByLiberationSans('Café & Résumé — €250')).toBe(true);
    expect(isSupportedByLiberationSans('三人沙发 🛋️')).toBe(false);
    expect(isSupportedByLiberationSans('キッチンキャビネット')).toBe(false);
  });

  it('generates a localized single-page landscape PDF for a 10-item room', async () => {
    const tinyPng =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';

    const furniture: FurnitureItem[] = [
      makeItem(1, 'Single Bed', 0),
      makeItem(2, 'Перегородка', 0),
      makeItem(3, 'Реечная перегородка', -90),
      makeItem(4, 'Кухонный модуль', -90),
      makeItem(5, 'Мойка с тумбой', -90),
      makeItem(6, 'Шкаф-купе', -90),
      makeItem(7, 'Унитаз', -270),
      makeItem(8, 'Перегородка', -90),
      makeItem(9, 'Барный стол', 0),
      makeItem(10, 'Душевая кабина', 0),
    ];

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(new Uint8Array([0, 1, 0, 0]), { status: 200 }))
    );

    const filename = await exportLayoutPDF({
      viewMode: '3d',
      bounds: { width: 500, depth: 400 },
      rooms: [makeRoom()],
      furniture,
      lightingMode: 'day',
      shadowsEnabled: true,
      totalPrice: 6047,
      title: 'Планировка квартиры',
      orientation: 'landscape',
      includeRooms: true,
      includeFurniture: true,
      capturedImage: { dataUrl: tinyPng, width: 800, height: 800 },
      locale: 'ru',
    });

    expect(filename).toBe('планировка-квартиры.pdf');
    expect(mockPdfState.savedNames).toEqual(['планировка-квартиры.pdf']);
    expect(mockPdfState.pagesCreated).toBe(1);
    expect(mockPdfState.textCalls).toContain('Планировка квартиры');
    expect(mockPdfState.textCalls).toContain('Гостиная');
    expect(mockPdfState.textCalls).toContain('Односпальная кровать');
    expect(mockPdfState.textCalls).toContain('Перегородка');
    expect(mockPdfState.textCalls).toContain('Итого');
    expect(mockPdfState.textCalls).toContain('90°');
  });
});
