import { useEffect, useRef, useState } from 'react';
import { Box, Check, FileUp, Loader2 } from 'lucide-react';
import {
  StudioAlert,
  StudioButton,
  StudioInput,
  StudioModal,
} from './ui/StudioPrimitives';
import {
  type UploadedModelResult,
  primeCustomModelCache,
  processUploadedModelFiles,
} from '../utils/customModels';
import { formatBytes } from '../utils/idb';
import { useStore } from '../store/useStore';
import type { CustomModelEntry } from '../types/domain';

interface UnitOption {
  key: 'm' | 'cm' | 'mm';
  label: string;
  factor: number;
}

const UNIT_OPTIONS: UnitOption[] = [
  { key: 'm', label: 'Meters (×100)', factor: 100 },
  { key: 'cm', label: 'Centimetres (×1)', factor: 1 },
  { key: 'mm', label: 'Millimetres (×0.1)', factor: 0.1 },
];

interface ImportModelModalProps {
  show: boolean;
  onHide?: () => void;
  onImported?: (entry: CustomModelEntry, placeInRoom: boolean) => void;
}

function ImportModelModal({ show, onHide, onImported }: ImportModelModalProps) {
  const { addCustomModel, addCustomModelToRoom } = useStore();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [parsed, setParsed] = useState<UploadedModelResult | null>(null);

  const [name, setName] = useState('');
  const [unitKey, setUnitKey] = useState<'m' | 'cm' | 'mm'>('cm');
  const [widthCm, setWidthCm] = useState<number | string>(100);
  const [depthCm, setDepthCm] = useState<number | string>(80);
  const [heightCm, setHeightCm] = useState<number | string>(80);
  const [price, setPrice] = useState<number | string>(0);

  useEffect(() => {
    if (!show) {
      setBusy(false);
      setError('');
      setDragActive(false);
      setParsed(null);
    }
  }, [show]);

  const applyUnitFactor = (rawSize: { x: number; y: number; z: number }, nextUnitKey: 'm' | 'cm' | 'mm') => {
    const opt = UNIT_OPTIONS.find((u) => u.key === nextUnitKey) || UNIT_OPTIONS[1];
    const clampDim = (v: number) => Math.max(5, Math.min(1200, Math.round(v * opt.factor)));
    setUnitKey(opt.key);
    setWidthCm(clampDim(rawSize.x));
    setHeightCm(clampDim(rawSize.y));
    setDepthCm(clampDim(rawSize.z));
  };

  const handleFiles = async (fileList: FileList | File[] | null) => {
    if (!fileList || fileList.length === 0) return;
    setError('');
    setBusy(true);
    try {
      const result = await processUploadedModelFiles(fileList);
      setParsed(result);
      setName(result.name);
      setUnitKey(result.suggestedUnit);
      setWidthCm(result.defaultWidth);
      setDepthCm(result.defaultDepth);
      setHeightCm(result.defaultHeight);
      setPrice(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to read 3D model file.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirm = (placeInRoom: boolean) => {
    if (!parsed) return;
    const entry = addCustomModel({
      name: name.trim() || parsed.name,
      blob: parsed.blob,
      defaultWidth: Math.max(5, Math.min(1200, Math.round(Number(widthCm) || parsed.defaultWidth))),
      defaultDepth: Math.max(5, Math.min(1200, Math.round(Number(depthCm) || parsed.defaultDepth))),
      defaultHeight: Math.max(5, Math.min(1200, Math.round(Number(heightCm) || parsed.defaultHeight))),
      price: Math.max(0, Number(price) || 0),
      meshCount: parsed.meshCount,
      sizeBytes: parsed.sizeBytes,
    });
    if (!entry) return;

    primeCustomModelCache(entry.id, parsed.previewScene, {
      rawSize: parsed.rawSize,
      rawMin: parsed.rawMin,
      meshCount: parsed.meshCount,
    });

    if (placeInRoom) {
      addCustomModelToRoom(entry);
    }
    onImported?.(entry, placeInRoom);
    onHide?.();
  };

  return (
    <StudioModal
      show={show}
      onHide={onHide}
      size="md"
      title={
        <>
          <Box className="h-4 w-4 text-slate-600" />
          <span>Import 3D Model (.GLB / .GLTF)</span>
        </>
      }
      subtitle="Models are packed into your local IndexedDB library and included in 3D & AR exports."
      footer={
        <>
          <StudioButton onClick={onHide}>Cancel</StudioButton>
          {parsed && (
            <>
              <StudioButton variant="secondary" onClick={() => handleConfirm(false)}>
                Save to Catalog
              </StudioButton>
              <StudioButton variant="primary" onClick={() => handleConfirm(true)}>
                <Check className="h-3.5 w-3.5" />
                <span>Save & Place in Room</span>
              </StudioButton>
            </>
          )}
        </>
      }
    >
      <div className="space-y-4">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            handleFiles(e.dataTransfer.files);
          }}
          className={`flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
            dragActive
              ? 'border-blue-500 bg-blue-50/70'
              : 'border-slate-200 bg-slate-50/70 hover:border-slate-300'
          }`}
        >
          {busy ? (
            <>
              <Loader2 className="h-7 w-7 animate-spin text-blue-600" />
              <p className="text-xs font-medium text-slate-700">Parsing geometry & packing textures…</p>
            </>
          ) : (
            <>
              <FileUp className="h-7 w-7 text-slate-400" />
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-slate-800">
                  Drop a .GLB file, or select .GLTF + .bin & texture files together
                </p>
                <p className="text-[11px] text-slate-500">
                  Supports Draco compression & embedded PBR textures up to 80 MB
                </p>
              </div>
              <StudioButton
                variant="secondary"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
              >
                Choose File(s)
              </StudioButton>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".glb,.gltf,.bin,.png,.jpg,.jpeg,.webp"
                className="hidden"
                onChange={(e) => {
                  handleFiles(e.target.files);
                  e.target.value = '';
                }}
              />
            </>
          )}
        </div>

        {error && <StudioAlert variant="danger">{error}</StudioAlert>}

        {parsed && (
          <div className="space-y-3.5 rounded-lg border border-slate-200 bg-white p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <div className="text-[11px] text-slate-600">
                <span className="font-semibold text-slate-900">{parsed.meshCount}</span>{' '}
                {parsed.meshCount === 1 ? 'mesh' : 'meshes'} ·{' '}
                <span className="font-mono">{formatBytes(parsed.sizeBytes)}</span>
                {parsed.hasTextures ? ' · Textured PBR' : ''}
              </div>
              <span className="rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 border border-emerald-200">
                Ready
              </span>
            </div>

            <div className="space-y-1">
              <label htmlFor="custom-model-name" className="text-[11px] font-medium text-slate-600">
                Catalog Name
              </label>
              <StudioInput
                id="custom-model-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Oak Dining Chair"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-slate-600">Source File Units</span>
                <span className="text-[10px] text-slate-400 font-mono">
                  Raw {parsed.rawSize.x.toFixed(2)} × {parsed.rawSize.z.toFixed(2)} × {parsed.rawSize.y.toFixed(2)}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {UNIT_OPTIONS.map((opt) => (
                  <StudioButton
                    key={opt.key}
                    size="xs"
                    active={unitKey === opt.key}
                    onClick={() => applyUnitFactor(parsed.rawSize, opt.key)}
                  >
                    {opt.label}
                  </StudioButton>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2">
              <div className="space-y-1">
                <label className="text-[11px] text-slate-500">Width (cm)</label>
                <StudioInput
                  type="number"
                  min={5}
                  max={1200}
                  value={widthCm}
                  onChange={(e) => setWidthCm(e.target.value)}
                  className="font-mono tabular-nums px-2"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-slate-500">Depth (cm)</label>
                <StudioInput
                  type="number"
                  min={5}
                  max={1200}
                  value={depthCm}
                  onChange={(e) => setDepthCm(e.target.value)}
                  className="font-mono tabular-nums px-2"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-slate-500">Height (cm)</label>
                <StudioInput
                  type="number"
                  min={5}
                  max={1200}
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  className="font-mono tabular-nums px-2"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-slate-500">Price ($)</label>
                <StudioInput
                  type="number"
                  min={0}
                  step="1"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="font-mono tabular-nums px-2"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </StudioModal>
  );
}

export default ImportModelModal;
