import type { jsPDF } from 'jspdf';
import type { FurnitureItem, LightingMode, Room, RoomBounds, ViewMode } from '../types/domain';
import { normalizeRotation } from './rotation';

export const downloadFile = (href: string, filename: string): void => {
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
};

export const formatAreaM2 = (room: Pick<Room, 'width' | 'depth'> | null | undefined): string =>
  (((Number(room?.width) || 0) * (Number(room?.depth) || 0)) / 10000).toFixed(2);

export interface CapturedLayoutImage {
  dataUrl: string;
  width: number;
  height: number;
}

export const captureLayoutImage = async ({
  viewMode,
  bounds,
  scale = 2,
}: {
  viewMode: ViewMode;
  bounds: Pick<RoomBounds, 'width' | 'depth'>;
  scale?: number;
}): Promise<CapturedLayoutImage> => {
  if (viewMode === '3d') {
    const canvas = document.querySelector<HTMLCanvasElement>('.canvas-container canvas');
    if (!canvas) throw new Error('3D view canvas not found.');
    const width = canvas.width || 1280;
    const height = canvas.height || 720;
    return {
      dataUrl: canvas.toDataURL('image/png'),
      width,
      height,
    };
  }

  const svg = document.querySelector<SVGSVGElement>('.canvas-container svg');
  if (!svg) throw new Error('2D floor plan view not found.');

  const fullViewBox = svg.getAttribute('data-full-viewbox') || svg.getAttribute('viewBox') || `0 0 ${bounds.width} ${bounds.depth}`;
  const viewBox = fullViewBox
    .split(/\s+/)
    .map(Number);
  const width = Math.max(1, viewBox[2] || bounds.width || 500);
  const height = Math.max(1, viewBox[3] || bounds.depth || 400);
  const bg = svg.style?.background || getComputedStyle(svg).backgroundColor || '#eef1f4';

  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('viewBox', fullViewBox);
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(width * scale));
  clone.setAttribute('height', String(height * scale));

  const xml = new XMLSerializer().serializeToString(clone);
  const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }));

  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Could not render 2D floor plan image.'));
      img.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas context unavailable.');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    return {
      dataUrl: canvas.toDataURL('image/png'),
      width: canvas.width,
      height: canvas.height,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
};

export const exportLayoutPNG = async ({
  viewMode,
  bounds,
  scale = 2,
}: {
  viewMode: ViewMode;
  bounds: Pick<RoomBounds, 'width' | 'depth'>;
  scale?: number;
}): Promise<string> => {
  const captured = await captureLayoutImage({ viewMode, bounds, scale });
  const filename = viewMode === '3d' ? 'furniture-design-3d.png' : 'furniture-design-2d.png';
  downloadFile(captured.dataUrl, filename);
  return filename;
};

export const downloadJSONText = (jsonText: string, filename = 'furniture-project.json'): void => {
  const blob = new Blob([jsonText], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  downloadFile(url, filename);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

interface TableColumn {
  label: string;
  width: number;
  align?: 'left' | 'right';
}

const drawTableHeader = (
  doc: jsPDF,
  columns: TableColumn[],
  startX: number,
  y: number,
  height: number,
  fill: [number, number, number] = [33, 37, 41]
) => {
  const totalWidth = columns.reduce((sum, col) => sum + col.width, 0);
  doc.setFillColor(...fill);
  doc.rect(startX, y, totalWidth, height, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);

  let cx = startX;
  for (const col of columns) {
    const textX = col.align === 'right' ? cx + col.width - 2.5 : cx + 2.5;
    doc.text(col.label, textX, y + height * 0.66, { align: col.align || 'left' });
    cx += col.width;
  }
};

export interface ExportPDFParams {
  viewMode: ViewMode;
  bounds: Pick<RoomBounds, 'width' | 'depth'>;
  rooms: Room[];
  furniture: FurnitureItem[];
  lightingMode: LightingMode;
  shadowsEnabled: boolean;
  totalPrice: number;
  title?: string;
  orientation?: 'landscape' | 'portrait';
  includeRooms?: boolean;
  includeFurniture?: boolean;
  capturedImage?: CapturedLayoutImage | null;
}

export const exportLayoutPDF = async ({
  viewMode,
  bounds,
  rooms,
  furniture,
  lightingMode,
  shadowsEnabled,
  totalPrice,
  title = 'Furniture Design Layout',
  orientation = 'landscape',
  includeRooms = true,
  includeFurniture = true,
  capturedImage = null,
}: ExportPDFParams): Promise<string> => {
  const [{ jsPDF: JsPDFCtor }, image] = await Promise.all([
    import('jspdf'),
    capturedImage ? Promise.resolve(capturedImage) : captureLayoutImage({ viewMode, bounds, scale: 2 }),
  ]);
  const doc = new JsPDFCtor({
    orientation: orientation === 'portrait' ? 'portrait' : 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  const footerReserve = 12;
  const dateText = new Date().toLocaleString();

  doc.setFillColor(33, 37, 41);
  doc.rect(0, 0, pageWidth, 22, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(String(title || 'Furniture Design Layout').trim(), margin, 10.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(210, 216, 222);
  const metaParts = [
    `Generated: ${dateText}`,
    `View: ${viewMode === '3d' ? '3D Perspective' : '2D Floor Plan'}`,
    `Lighting: ${lightingMode === 'evening' ? 'Evening' : 'Day'}`,
    `Shadows: ${shadowsEnabled ? 'On' : 'Off'}`,
    `Rooms: ${rooms.length}`,
    `Items: ${furniture.length}`,
  ];
  doc.text(metaParts.join('   |   '), margin, 17);

  let cursorY = 28;

  const hasTablesBelow = includeRooms || (includeFurniture && furniture.length > 0);
  const maxImgHeight = hasTablesBelow
    ? (orientation === 'portrait' ? 120 : 102)
    : pageHeight - cursorY - footerReserve - 4;
  const maxImgWidth = contentWidth - 4;
  const imgAspect = image.width / Math.max(1, image.height);
  let drawW = maxImgWidth;
  let drawH = drawW / imgAspect;
  if (drawH > maxImgHeight) {
    drawH = maxImgHeight;
    drawW = drawH * imgAspect;
  }
  const frameX = margin;
  const frameY = cursorY;
  const frameH = drawH + 4;
  const imgX = frameX + (contentWidth - drawW) / 2;
  const imgY = frameY + 2;

  doc.setDrawColor(210, 216, 222);
  doc.setFillColor(248, 249, 250);
  doc.roundedRect(frameX, frameY, contentWidth, frameH, 2, 2, 'FD');
  doc.addImage(image.dataUrl, 'PNG', imgX, imgY, drawW, drawH, undefined, 'FAST');

  cursorY = frameY + frameH + 7;

  const ensureSpace = (needed: number) => {
    if (cursorY + needed > pageHeight - footerReserve) {
      doc.addPage();
      cursorY = margin;
    }
  };

  if (includeRooms && rooms.length > 0) {
    ensureSpace(24);
    doc.setTextColor(33, 37, 41);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text('Rooms Summary', margin, cursorY);
    cursorY += 3;

    const roomCols: TableColumn[] = [
      { label: 'Room', width: contentWidth * 0.36, align: 'left' },
      { label: 'Width × Depth × Height', width: contentWidth * 0.34, align: 'left' },
      { label: 'Floor Area', width: contentWidth * 0.16, align: 'right' },
      { label: 'Items', width: contentWidth * 0.14, align: 'right' },
    ];
    const rowH = 6.5;
    drawTableHeader(doc, roomCols, margin, cursorY, rowH, [52, 58, 64]);
    cursorY += rowH;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    rooms.forEach((room, idx) => {
      if (cursorY + rowH > pageHeight - footerReserve) {
        doc.addPage();
        cursorY = margin;
        drawTableHeader(doc, roomCols, margin, cursorY, rowH, [52, 58, 64]);
        cursorY += rowH;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
      }
      if (idx % 2 === 1) {
        doc.setFillColor(246, 248, 250);
        doc.rect(margin, cursorY, contentWidth, rowH, 'F');
      }
      doc.setDrawColor(228, 232, 236);
      doc.line(margin, cursorY + rowH, margin + contentWidth, cursorY + rowH);
      doc.setTextColor(33, 37, 41);

      const roomItems = furniture.filter((item) => {
        const cx = item.x + item.width / 2;
        const cy = item.y + item.depth / 2;
        return cx >= room.x && cx <= room.x + room.width && cy >= room.y && cy <= room.y + room.depth;
      }).length;

      let cx = margin;
      const values = [
        room.name || `Room ${idx + 1}`,
        `${room.width} × ${room.depth} × ${room.height} cm`,
        `${formatAreaM2(room)} m²`,
        String(roomItems),
      ];
      roomCols.forEach((col, ci) => {
        const textX = col.align === 'right' ? cx + col.width - 2.5 : cx + 2.5;
        doc.text(values[ci], textX, cursorY + rowH * 0.66, { align: col.align || 'left' });
        cx += col.width;
      });
      cursorY += rowH;
    });

    cursorY += 6;
  }

  if (includeFurniture) {
    ensureSpace(24);
    doc.setTextColor(33, 37, 41);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text('Furniture Schedule', margin, cursorY);
    cursorY += 3;

    if (furniture.length === 0) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8.5);
      doc.setTextColor(108, 117, 125);
      doc.text('No furniture items placed in the layout.', margin, cursorY + 5);
      cursorY += 10;
    } else {
      const cols: TableColumn[] = [
        { label: '#', width: contentWidth * 0.06, align: 'left' },
        { label: 'Item', width: contentWidth * 0.28, align: 'left' },
        { label: 'Dimensions (W × D × H)', width: contentWidth * 0.26, align: 'left' },
        { label: 'Position (X, Y)', width: contentWidth * 0.16, align: 'left' },
        { label: 'Rotation', width: contentWidth * 0.10, align: 'right' },
        { label: 'Price', width: contentWidth * 0.14, align: 'right' },
      ];
      const rowH = 6.5;
      drawTableHeader(doc, cols, margin, cursorY, rowH, [13, 110, 253]);
      cursorY += rowH;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      furniture.forEach((item, idx) => {
        if (cursorY + rowH > pageHeight - footerReserve) {
          doc.addPage();
          cursorY = margin;
          drawTableHeader(doc, cols, margin, cursorY, rowH, [13, 110, 253]);
          cursorY += rowH;
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(8.5);
        }
        if (idx % 2 === 1) {
          doc.setFillColor(246, 248, 250);
          doc.rect(margin, cursorY, contentWidth, rowH, 'F');
        }
        doc.setDrawColor(228, 232, 236);
        doc.line(margin, cursorY + rowH, margin + contentWidth, cursorY + rowH);
        doc.setTextColor(33, 37, 41);

        const yaw = Math.round(normalizeRotation(item.rotation).y || 0);
        const price = Number(item.price) || 0;
        const values = [
          String(idx + 1),
          String(item.name || item.type || 'Item').slice(0, 34),
          `${item.width} × ${item.depth} × ${item.height} cm`,
          `${Math.round(item.x)}, ${Math.round(item.y)} cm`,
          `${yaw}°`,
          `$${price.toFixed(2)}`,
        ];
        let cx = margin;
        cols.forEach((col, ci) => {
          const textX = col.align === 'right' ? cx + col.width - 2.5 : cx + 2.5;
          doc.text(values[ci], textX, cursorY + rowH * 0.66, { align: col.align || 'left' });
          cx += col.width;
        });
        cursorY += rowH;
      });

      ensureSpace(rowH + 2);
      doc.setFillColor(233, 236, 239);
      doc.rect(margin, cursorY, contentWidth, rowH + 0.8, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(33, 37, 41);
      doc.text('Total', margin + 2.5, cursorY + (rowH + 0.8) * 0.66);
      doc.text(
        `$${(Number(totalPrice) || 0).toFixed(2)}`,
        margin + contentWidth - 2.5,
        cursorY + (rowH + 0.8) * 0.66,
        { align: 'right' }
      );
      cursorY += rowH + 4;
    }
  }

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(134, 142, 150);
    doc.text(
      `Furniture Designer  ·  Page ${p} of ${totalPages}`,
      pageWidth / 2,
      pageHeight - 6,
      { align: 'center' }
    );
  }

  const slug = String(title || 'furniture-design-layout')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'furniture-design-layout';
  const filename = `${slug}.pdf`;
  doc.save(filename);
  return filename;
};
