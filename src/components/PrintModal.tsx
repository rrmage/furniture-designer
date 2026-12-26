import { Download, FileText, Loader2, Printer } from 'lucide-react';
import { translateCatalogItemName, useI18n } from '../i18n';
import { type CapturedLayoutImage, formatAreaM2, normalizeDisplayYaw } from '../utils/exportLayout';
import {
  StudioAlert,
  StudioButton,
  StudioInput,
  StudioModal,
  StudioSelect,
} from './ui/StudioPrimitives';
import type { FurnitureItem, LightingMode, Room, ViewMode } from '../types/domain';

interface PrintModalProps {
  show: boolean;
  onHide: () => void;
  title: string;
  onTitleChange: (title: string) => void;
  orientation: 'landscape' | 'portrait';
  onOrientationChange: (orientation: 'landscape' | 'portrait') => void;
  includeRooms: boolean;
  onIncludeRoomsChange: (checked: boolean) => void;
  includeFurniture: boolean;
  onIncludeFurnitureChange: (checked: boolean) => void;
  previewImage: CapturedLayoutImage | null;
  loading: boolean;
  error: string;
  rooms: Room[];
  furniture: FurnitureItem[];
  totalPrice: number;
  viewMode: ViewMode;
  lightingMode: LightingMode;
  shadowsEnabled: boolean;
  onDownloadPNG: () => void;
  onDownloadPDF: () => void;
  onPrint: () => void;
  busyAction: 'png' | 'pdf' | '';
}

function PrintModal({
  show,
  onHide,
  title,
  onTitleChange,
  orientation,
  onOrientationChange,
  includeRooms,
  onIncludeRoomsChange,
  includeFurniture,
  onIncludeFurnitureChange,
  previewImage,
  loading,
  error,
  rooms,
  furniture,
  totalPrice,
  viewMode,
  lightingMode,
  shadowsEnabled,
  onDownloadPNG,
  onDownloadPDF,
  onPrint,
  busyAction,
}: PrintModalProps) {
  const locale = useI18n((s) => s.locale);
  const t = useI18n((s) => s.t);
  return (
    <StudioModal
      show={show}
      onHide={onHide}
      size="xl"
      title={
        <>
          <Printer className="h-4 w-4 text-slate-500" />
          <span>{t('print.modalTitle')}</span>
        </>
      }
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-slate-500">
            {t('print.iframeNote')}
          </span>
          <div className="flex items-center gap-1.5">
            <StudioButton onClick={onHide}>{t('common.close')}</StudioButton>
            <StudioButton
              onClick={onDownloadPNG}
              disabled={loading || !previewImage || Boolean(busyAction)}
            >
              <Download className="h-3.5 w-3.5" />
              <span>{busyAction === 'png' ? t('print.savingPng') : 'PNG'}</span>
            </StudioButton>
            <StudioButton
              onClick={onDownloadPDF}
              disabled={loading || !previewImage || Boolean(busyAction)}
            >
              <FileText className="h-3.5 w-3.5" />
              <span>{busyAction === 'pdf' ? t('print.generatingPdf') : 'PDF'}</span>
            </StudioButton>
            <StudioButton
              variant="primary"
              onClick={onPrint}
              disabled={loading || !previewImage || Boolean(busyAction)}
            >
              <Printer className="h-3.5 w-3.5" />
              <span>{t('print.printBtn')}</span>
            </StudioButton>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {error && <StudioAlert variant="danger">{error}</StudioAlert>}

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-5 space-y-1">
            <label htmlFor="print-layout-title" className="text-[11px] font-medium text-slate-600">
              {t('print.sheetTitle')}
            </label>
            <StudioInput
              id="print-layout-title"
              type="text"
              value={title}
              onChange={(e) => onTitleChange(e.target.value)}
              placeholder={t('app.printLayoutDefaultTitle')}
            />
          </div>
          <div className="md:col-span-3 space-y-1">
            <label htmlFor="print-orientation" className="text-[11px] font-medium text-slate-600">
              {t('print.orientation')}
            </label>
            <StudioSelect
              id="print-orientation"
              value={orientation}
              onChange={(e) => onOrientationChange(e.target.value === 'portrait' ? 'portrait' : 'landscape')}
            >
              <option value="landscape">{t('print.landscape')}</option>
              <option value="portrait">{t('print.portrait')}</option>
            </StudioSelect>
          </div>
          <div className="md:col-span-4 space-y-1.5 text-xs text-slate-700 pb-0.5">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={includeRooms}
                onChange={(e) => onIncludeRoomsChange(e.target.checked)}
                className="rounded border-slate-300 text-slate-900 focus:ring-blue-600"
              />
              <span>{t('print.includeRooms')}</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={includeFurniture}
                onChange={(e) => onIncludeFurnitureChange(e.target.checked)}
                className="rounded border-slate-300 text-slate-900 focus:ring-blue-600"
              />
              <span>{t('print.includeFurniture')}</span>
            </label>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-100 p-4 flex justify-center">
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-2 py-16 text-xs text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
              <span>{t('print.preparing')}</span>
            </div>
          ) : (
            <div
              className={`w-full rounded-md border border-slate-200 bg-white p-5 shadow-sm space-y-4 ${
                orientation === 'portrait' ? 'max-w-[560px]' : 'max-w-[820px]'
              }`}
            >
              <div className="border-b-2 border-slate-900 pb-2.5">
                <div className="text-base font-bold text-slate-900">{title || t('app.printLayoutDefaultTitle')}</div>
                <div className="text-[11px] text-slate-500">
                  {t('print.metaLine', {
                    view: viewMode === '3d' ? '3D' : '2D',
                    lighting: lightingMode === 'evening' ? t('editor.evening') : t('editor.day'),
                    shadows: shadowsEnabled ? t('print.on') : t('print.off'),
                    rooms: rooms.length,
                    items: furniture.length,
                  })}
                </div>
              </div>

              {previewImage?.dataUrl ? (
                <div className="flex justify-center rounded border border-slate-200 bg-slate-50 p-2">
                  <img
                    src={previewImage.dataUrl}
                    alt={t('print.previewAlt')}
                    className="max-h-[340px] w-auto object-contain"
                  />
                </div>
              ) : (
                <div className="rounded border border-dashed border-slate-200 bg-slate-50 py-10 text-center text-xs text-slate-400">
                  {t('print.previewUnavailable')}
                </div>
              )}

              {includeRooms && rooms.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-900">{t('print.roomsSummary')}</div>
                  <table className="w-full border-collapse text-[11px] tabular-nums">
                    <thead>
                      <tr className="bg-slate-900 text-white text-left">
                        <th className="px-2.5 py-1.5 font-semibold">{t('print.room')}</th>
                        <th className="px-2.5 py-1.5 font-semibold">{t('print.dimensions')}</th>
                        <th className="px-2.5 py-1.5 font-semibold text-right">{t('print.area')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {rooms.map((room, idx) => (
                        <tr key={room.id || idx}>
                          <td className="px-2.5 py-1.5 text-slate-800">{room.name || `${t('print.room')} ${idx + 1}`}</td>
                          <td className="px-2.5 py-1.5 font-mono text-slate-600">{room.width}×{room.depth}×{room.height} cm</td>
                          <td className="px-2.5 py-1.5 font-mono text-right text-slate-800">{formatAreaM2(room)} m²</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {includeFurniture && (
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-900">{t('print.furnitureSchedule')}</div>
                  {furniture.length === 0 ? (
                    <div className="text-[11px] text-slate-400">{t('print.noFurnitureModal')}</div>
                  ) : (
                    <table className="w-full border-collapse text-[11px] tabular-nums">
                      <thead>
                        <tr className="bg-slate-900 text-white text-left">
                          <th className="px-2.5 py-1.5 font-semibold">#</th>
                          <th className="px-2.5 py-1.5 font-semibold">{t('print.item')}</th>
                          <th className="px-2.5 py-1.5 font-semibold">{t('print.dimensions')}</th>
                          <th className="px-2.5 py-1.5 font-semibold text-right">{t('print.yaw')}</th>
                          <th className="px-2.5 py-1.5 font-semibold text-right">{t('print.price')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {furniture.map((item, idx) => (
                          <tr key={item.id || idx}>
                            <td className="px-2.5 py-1.5 font-mono text-slate-500">{idx + 1}</td>
                            <td className="px-2.5 py-1.5 text-slate-800">{translateCatalogItemName(locale, item.name || item.type || t('print.item'))}</td>
                            <td className="px-2.5 py-1.5 font-mono text-slate-600">{item.width}×{item.depth}×{item.height} cm</td>
                            <td className="px-2.5 py-1.5 font-mono text-right text-slate-600">{normalizeDisplayYaw(item.rotation)}°</td>
                            <td className="px-2.5 py-1.5 font-mono text-right text-slate-800">${(Number(item.price) || 0).toFixed(2)}</td>
                          </tr>
                        ))}
                        <tr className="bg-slate-100 font-semibold text-slate-900">
                          <td colSpan={4} className="px-2.5 py-1.5">{t('print.total')}</td>
                          <td className="px-2.5 py-1.5 font-mono text-right">${(Number(totalPrice) || 0).toFixed(2)}</td>
                        </tr>
                      </tbody>
                    </table>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </StudioModal>
  );
}

export default PrintModal;
