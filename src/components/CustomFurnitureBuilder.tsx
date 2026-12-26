import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, Environment, Grid, Lightformer, OrbitControls } from '@react-three/drei';
import {
  Box,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Layers,
  Link2,
  Pause,
  Play,
  Plus,
  Save,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Wand2,
  Wrench,
  X,
} from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useI18n } from '../i18n';
import { useStore } from '../store/useStore';
import type {
  CustomFurnitureJoint,
  CustomFurniturePart,
  CustomFurnitureSpec,
  FastenerKind,
} from '../types/domain';
import {
  FASTENER_CATALOG,
  PART_MATERIAL_PRESETS,
  PART_TEMPLATES,
  STARTER_TEMPLATES,
  autoDetectJoints,
  cloneCustomSpec,
  computeCustomBuildSummary,
  createPartFromTemplate,
  estimatePartPrice,
  exportCustomBuildCSV,
  getFastenerPreset,
  getPartMaterialPreset,
  makeJointId,
  makePartId,
} from '../utils/customFurniture';
import CustomFurnitureMesh from './CustomFurnitureMesh';
import ExplodeSettingsPanel from './ExplodeSettingsPanel';
import { StudioButton, StudioInput, StudioSelect } from './ui/StudioPrimitives';

type InspectorTab = 'part' | 'fasteners' | 'bom';

function CustomFurnitureBuilder() {
  const {
    builderOpen,
    builderEditingItemId,
    builderEditingBlueprintId,
    furniture,
    customBlueprints,
    closeFurnitureBuilder,
    saveCustomBlueprint,
    placeCustomBuildInRoom,
    updateCustomBuildOnItem,
    explodeSettings,
    setExplodeSettings,
    resetExplodeSettings,
  } = useStore(
    useShallow((s) => ({
      builderOpen: s.builderOpen,
      builderEditingItemId: s.builderEditingItemId,
      builderEditingBlueprintId: s.builderEditingBlueprintId,
      furniture: s.furniture,
      customBlueprints: s.customBlueprints,
      closeFurnitureBuilder: s.closeFurnitureBuilder,
      saveCustomBlueprint: s.saveCustomBlueprint,
      placeCustomBuildInRoom: s.placeCustomBuildInRoom,
      updateCustomBuildOnItem: s.updateCustomBuildOnItem,
      explodeSettings: s.explodeSettings,
      setExplodeSettings: s.setExplodeSettings,
      resetExplodeSettings: s.resetExplodeSettings,
    }))
  );

  const t = useI18n((s) => s.t);
  const [name, setName] = useState('Custom Bookshelf');
  const [spec, setSpec] = useState<CustomFurnitureSpec>(() => STARTER_TEMPLATES[0].build().spec);
  const [selectedPartId, setSelectedPartId] = useState<string | null>(null);
  const [selectedJointId, setSelectedJointId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<InspectorTab>('part');
  const [compactPane, setCompactPane] = useState<'parts' | 'view' | 'inspector'>('view');
  const [explode, setExplode] = useState(0);
  const [animateExplode, setAnimateExplode] = useState(false);
  const [showJointLines, setShowJointLines] = useState(true);
  const [showExplodeControls, setShowExplodeControls] = useState(false);
  const [xray, setXray] = useState(false);
  const [showFasteners, setShowFasteners] = useState(true);
  const [savedToast, setSavedToast] = useState('');
  const [contextLost, setContextLost] = useState(false);
  const cleanupContextRef = useRef<(() => void) | null>(null);

  useEffect(() => () => {
    cleanupContextRef.current?.();
  }, []);

  const handleCanvasCreated = useCallback(({ gl }: { gl: { domElement: HTMLCanvasElement; shadowMap: { needsUpdate: boolean } } }) => {
    cleanupContextRef.current?.();
    const dom = gl.domElement;
    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      gl.shadowMap.needsUpdate = true;
      setContextLost(false);
    };
    dom.addEventListener('webglcontextlost', onContextLost, false);
    dom.addEventListener('webglcontextrestored', onContextRestored, false);
    cleanupContextRef.current = () => {
      dom.removeEventListener('webglcontextlost', onContextLost, false);
      dom.removeEventListener('webglcontextrestored', onContextRestored, false);
    };
  }, []);

  // Manual joint form state
  const [newJointA, setNewJointA] = useState('');
  const [newJointB, setNewJointB] = useState('');
  const [newJointFastener, setNewJointFastener] = useState<FastenerKind>('confirmat');
  const [newJointQty, setNewJointQty] = useState(2);

  useEffect(() => {
    if (!builderOpen) return;
    setExplode(0);
    setAnimateExplode(false);
    setShowJointLines(true);
    setXray(false);
    setSavedToast('');
    setSelectedJointId(null);

    if (builderEditingItemId != null) {
      const item = furniture.find((f) => f.id === builderEditingItemId);
      if (item?.customBuild) {
        const cloned = cloneCustomSpec(item.customBuild);
        setName(item.name);
        setSpec(cloned);
        setSelectedPartId(cloned.parts[0]?.id ?? null);
        setShowFasteners(cloned.showFasteners !== false);
        setActiveTab('part');
        return;
      }
    }

    if (builderEditingBlueprintId) {
      const bp = customBlueprints.find((b) => b.id === builderEditingBlueprintId);
      if (bp) {
        const cloned = cloneCustomSpec(bp.spec);
        setName(bp.name);
        setSpec(cloned);
        setSelectedPartId(cloned.parts[0]?.id ?? null);
        setShowFasteners(cloned.showFasteners !== false);
        setActiveTab('part');
        return;
      }
    }

    const starter = STARTER_TEMPLATES[0].build();
    setName(starter.name);
    setSpec(starter.spec);
    setSelectedPartId(starter.spec.parts[0]?.id ?? null);
    setShowFasteners(true);
    setActiveTab('part');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [builderOpen, builderEditingItemId, builderEditingBlueprintId]);

  useEffect(() => {
    if (!builderOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeFurnitureBuilder();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [builderOpen, closeFurnitureBuilder]);

  useEffect(() => {
    if (spec.parts.length >= 2) {
      if (!newJointA || !spec.parts.some((p) => p.id === newJointA)) {
        setNewJointA(spec.parts[0].id);
      }
      if (!newJointB || !spec.parts.some((p) => p.id === newJointB) || newJointB === newJointA) {
        const alt = spec.parts.find((p) => p.id !== (newJointA || spec.parts[0].id));
        if (alt) setNewJointB(alt.id);
      }
    }
  }, [spec.parts, newJointA, newJointB]);

  const summary = useMemo(() => computeCustomBuildSummary(spec), [spec]);

  if (!builderOpen) return null;

  const selectedPart = spec.parts.find((p) => p.id === selectedPartId) || null;
  const maxDim = Math.max(summary.bounds.width, summary.bounds.depth, summary.bounds.height, 80);

  const showToast = (msg: string) => {
    setSavedToast(msg);
    setTimeout(() => setSavedToast(''), 2200);
  };

  const handleLoadTemplate = (templateId: string) => {
    const tpl = STARTER_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    const built = tpl.build();
    setName(built.name);
    setSpec(built.spec);
    setSelectedPartId(built.spec.parts[0]?.id ?? null);
    setSelectedJointId(null);
    setExplode(0);
    setAnimateExplode(false);
  };

  const handleAddPart = (tplIndex: number) => {
    const tpl = PART_TEMPLATES[tplIndex];
    if (!tpl) return;
    const countSame = spec.parts.filter((p) => p.kind === tpl.kind).length + 1;
    const part = createPartFromTemplate(tpl, {
      name: `${tpl.label} ${countSame}`,
      y: Math.min(summary.bounds.height, tpl.defaultY),
    });
    setSpec((prev) => ({ ...prev, parts: [...prev.parts, part] }));
    setSelectedPartId(part.id);
    setActiveTab('part');
  };

  const handleUpdatePart = (partId: string, patch: Partial<CustomFurniturePart>) => {
    setSpec((prev) => ({
      ...prev,
      parts: prev.parts.map((p) => (p.id === partId ? { ...p, ...patch } : p)),
    }));
  };

  const handleDuplicatePart = (partId: string) => {
    const src = spec.parts.find((p) => p.id === partId);
    if (!src) return;
    const copy: CustomFurniturePart = {
      ...src,
      id: makePartId(),
      name: `${src.name} Copy`,
      x: Math.round((src.x + 6) * 10) / 10,
      y: Math.round((src.y + 4) * 10) / 10,
    };
    setSpec((prev) => ({ ...prev, parts: [...prev.parts, copy] }));
    setSelectedPartId(copy.id);
  };

  const handleDeletePart = (partId: string) => {
    setSpec((prev) => {
      const nextParts = prev.parts.filter((p) => p.id !== partId);
      const nextJoints = prev.joints.filter((j) => j.partAId !== partId && j.partBId !== partId);
      if (selectedPartId === partId) {
        setSelectedPartId(nextParts[0]?.id ?? null);
      }
      return { ...prev, parts: nextParts, joints: nextJoints };
    });
  };

  const handleAutoDetectJoints = () => {
    setSpec((prev) => {
      const detected = autoDetectJoints(prev.parts, prev.joints);
      showToast(t('builder.detectedJoints', { count: detected.length }));
      return { ...prev, joints: detected };
    });
    setShowFasteners(true);
  };

  const handleAddJoint = () => {
    if (!newJointA || !newJointB || newJointA === newJointB) return;
    const joint: CustomFurnitureJoint = {
      id: makeJointId(),
      partAId: newJointA,
      partBId: newJointB,
      fastener: newJointFastener,
      quantity: Math.max(1, Math.min(8, Math.round(newJointQty) || 1)),
    };
    setSpec((prev) => ({ ...prev, joints: [...prev.joints, joint] }));
    setSelectedJointId(joint.id);
    setShowFasteners(true);
  };

  const handleUpdateJoint = (jointId: string, patch: Partial<CustomFurnitureJoint>) => {
    setSpec((prev) => ({
      ...prev,
      joints: prev.joints.map((j) => (j.id === jointId ? { ...j, ...patch } : j)),
    }));
  };

  const handleDeleteJoint = (jointId: string) => {
    setSpec((prev) => ({
      ...prev,
      joints: prev.joints.filter((j) => j.id !== jointId),
    }));
    if (selectedJointId === jointId) setSelectedJointId(null);
  };

  const handleSaveBlueprint = () => {
    if (spec.parts.length === 0) return;
    saveCustomBlueprint(
      name,
      { ...spec, showFasteners },
      builderEditingBlueprintId || spec.blueprintId
    );
    showToast(t('builder.savedToast'));
  };

  const handleApplyToRoom = () => {
    if (spec.parts.length === 0) return;
    const finalSpec: CustomFurnitureSpec = { ...spec, showFasteners };
    const bp = saveCustomBlueprint(
      name,
      finalSpec,
      builderEditingBlueprintId || spec.blueprintId
    );
    if (builderEditingItemId != null) {
      updateCustomBuildOnItem(builderEditingItemId, name, finalSpec, bp.id);
    } else {
      placeCustomBuildInRoom(name, finalSpec, bp.id);
    }
    closeFurnitureBuilder();
  };

  const isEditingExistingItem = builderEditingItemId != null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-0 sm:p-3"
      role="dialog"
      aria-modal="true"
      aria-label={t('builder.title')}
    >
      <div className="flex h-[100dvh] w-full flex-col overflow-hidden rounded-none border-0 border-slate-200 bg-white shadow-2xl sm:h-[92vh] sm:w-[96vw] sm:max-w-[1320px] sm:rounded-2xl sm:border">
        {/* Top Studio Bar */}
        <header className="pt-safe flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2 sm:px-4 sm:py-2.5">
          <div className="flex items-center gap-2 min-w-0 sm:gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white shadow-sm">
              <Wrench className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  aria-label={t('builder.nameAria')}
                  className="w-[135px] rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-sm font-semibold text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 sm:w-[210px]"
                />
                <span className="hidden sm:inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums text-slate-700">
                  {summary.bounds.width}×{summary.bounds.depth}×{summary.bounds.height} cm
                </span>
                <span className="hidden md:inline-flex items-center rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-emerald-800">
                  {t('builder.estPrice', { price: summary.totalCost.toFixed(2) })}
                </span>
              </div>
              <p className="mt-0.5 hidden truncate text-[10px] text-slate-500 sm:block">
                {t('builder.summaryLine', {
                  parts: summary.partCount,
                  fasteners: summary.totalFastenerCount,
                  area: summary.totalSheetAreaM2,
                })}
                {savedToast && (
                  <span className="ml-2 font-semibold text-emerald-700">· {savedToast}</span>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <StudioButton variant="secondary" size="sm" onClick={handleSaveBlueprint} disabled={spec.parts.length === 0}>
              <Save className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t('builder.saveLibrary')}</span>
            </StudioButton>
            <StudioButton variant="accent" size="sm" onClick={handleApplyToRoom} disabled={spec.parts.length === 0}>
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{isEditingExistingItem ? t('builder.updateItem') : t('builder.placeInRoom')}</span>
              <span className="sm:hidden">{isEditingExistingItem ? t('builder.updateShort') : t('builder.placeShort')}</span>
            </StudioButton>
            <button
              type="button"
              onClick={closeFurnitureBuilder}
              className="ml-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 sm:ml-1"
              aria-label={t('builder.closeAria')}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Compact pane switcher (< lg) */}
        <div className="grid shrink-0 grid-cols-3 gap-1 border-b border-slate-200 bg-slate-100/80 p-1.5 lg:hidden" role="tablist">
          {([
            { id: 'parts', label: t('builder.tabParts') },
            { id: 'view', label: t('builder.tabView') },
            { id: 'inspector', label: t('builder.tabInspector') },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={compactPane === tab.id}
              onClick={() => setCompactPane(tab.id)}
              className={`rounded-md py-1.5 text-xs font-semibold transition-colors ${
                compactPane === tab.id
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Main 3-Pane Workspace */}
        <div className="flex min-h-0 flex-1 overflow-hidden">
          {/* Left Rail: Templates & Parts */}
          <aside className={`${compactPane === 'parts' ? 'flex' : 'hidden lg:flex'} studio-scroll pb-safe w-full shrink-0 flex-col overflow-y-auto border-r border-slate-200 bg-slate-50/70 lg:w-[250px]`}>
            <div className="border-b border-slate-200 p-2.5 space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700">
                <Sparkles className="h-3.5 w-3.5 text-blue-600" />
                <span>{t('builder.starterTemplates')}</span>
              </div>
              <div className="grid grid-cols-2 gap-1">
                {STARTER_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleLoadTemplate(tpl.id)}
                    title={tpl.subtitle}
                    className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-left transition-colors hover:border-blue-300 hover:bg-blue-50/50"
                  >
                    <div className="truncate text-[10.5px] font-semibold text-slate-800">{tpl.name}</div>
                    <div className="truncate text-[9.5px] text-slate-500">{tpl.subtitle}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="border-b border-slate-200 p-2.5 space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700">
                <Plus className="h-3.5 w-3.5 text-slate-500" />
                <span>{t('builder.addPart')}</span>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {PART_TEMPLATES.map((tpl, idx) => (
                  <button
                    key={tpl.label}
                    type="button"
                    onClick={() => handleAddPart(idx)}
                    className="rounded-md border border-slate-200 bg-white px-1.5 py-1.5 text-[10px] font-medium text-slate-700 transition-colors hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700"
                  >
                    + {tpl.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 p-2.5 space-y-1">
              <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-slate-700">
                <span className="inline-flex items-center gap-1.5">
                  <Layers className="h-3.5 w-3.5 text-slate-500" />
                  <span>{t('builder.partsHeading', { count: spec.parts.length })}</span>
                </span>
              </div>
              {spec.parts.length === 0 ? (
                <p className="rounded-md border border-dashed border-slate-200 px-3 py-4 text-center text-[11px] text-slate-400">
                  {t('builder.partsEmpty')}
                </p>
              ) : (
                spec.parts.map((part) => {
                  const active = part.id === selectedPartId;
                  return (
                    <div
                      key={part.id}
                      onClick={() => {
                        setSelectedPartId(part.id);
                        setActiveTab('part');
                      }}
                      className={`group flex cursor-pointer items-center gap-2 rounded-md border px-2 py-1.5 transition-colors ${
                        active
                          ? 'border-blue-500 bg-blue-50/80 text-blue-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <span
                        className="h-3.5 w-3.5 shrink-0 rounded border border-black/15"
                        style={{ backgroundColor: part.color }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[11px] font-semibold">{part.name}</div>
                        <div className="font-mono text-[9.5px] text-slate-500 tabular-nums">
                          {part.width}×{part.height}×{part.depth}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDuplicatePart(part.id);
                        }}
                        title={t('builder.duplicatePart')}
                        className="rounded p-1 text-slate-400 opacity-100 hover:bg-slate-100 hover:text-slate-700 lg:p-0.5 lg:opacity-0 lg:group-hover:opacity-100"
                      >
                        <Copy className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeletePart(part.id);
                        }}
                        title={t('builder.deletePart')}
                        className="rounded p-1 text-slate-400 opacity-100 hover:bg-red-50 hover:text-red-600 lg:p-0.5 lg:opacity-0 lg:group-hover:opacity-100"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </aside>

          {/* Center Interactive 3D Viewport */}
          <div className={`${compactPane === 'view' ? 'flex' : 'hidden lg:flex'} relative min-h-0 flex-1 flex-col bg-slate-100`}>
            <Canvas
              shadows
              camera={{ position: [maxDim * 1.45, maxDim * 1.05, maxDim * 1.65], fov: 42, near: 1, far: 5000 }}
              onCreated={handleCanvasCreated}
              onPointerMissed={() => setSelectedPartId(null)}
            >
              <color attach="background" args={['#eef2f6']} />
              <ambientLight intensity={0.6} />
              <directionalLight
                position={[180, 260, 200]}
                intensity={1.3}
                castShadow
                shadow-mapSize={[1024, 1024]}
              />
              <directionalLight position={[-150, 120, -140]} intensity={0.45} color="#dbeafe" />
              <Environment resolution={128} frames={1}>
                <Lightformer form="rect" intensity={1.8} position={[0, 10, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[20, 20, 1]} />
                <Lightformer form="circle" intensity={1.2} position={[10, 5, 10]} scale={6} />
              </Environment>

              <Grid
                position={[0, 0, 0]}
                args={[400, 400]}
                cellSize={10}
                cellThickness={0.5}
                cellColor="#cbd5e1"
                sectionSize={50}
                sectionThickness={1}
                sectionColor="#94a3b8"
                fadeDistance={650}
              />
              <ContactShadows position={[0, 0.05, 0]} opacity={0.32} scale={maxDim * 3} blur={2.4} far={250} />

              <CustomFurnitureMesh
                spec={spec}
                isRealistic
                selectedPartId={selectedPartId}
                selectedJointId={selectedJointId}
                explodeFactor={explode}
                explodeSettings={explodeSettings}
                animateExplode={animateExplode}
                onExplodeProgress={setExplode}
                showConnectionLines={showJointLines}
                showJointLabels
                xray={xray}
                showFasteners={showFasteners}
                onPartClick={(pid) => {
                  setSelectedPartId(pid);
                  setActiveTab('part');
                }}
                onJointClick={(jid) => {
                  setSelectedJointId(jid);
                  setActiveTab('fasteners');
                }}
              />

              <OrbitControls makeDefault target={[0, summary.bounds.height * 0.48, 0]} />
            </Canvas>

            {contextLost && (
              <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-100/95 p-4 text-center">
                <div className="max-w-xs rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                  <p className="text-xs font-semibold text-slate-900">{t('builder.contextLostTitle')}</p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {t('builder.contextLostDesc')}
                  </p>
                </div>
              </div>
            )}

            {/* Floating Explode Distance & Axis Separation Controls Panel */}
            {showExplodeControls && (
              <div className="absolute inset-x-2 top-2 z-20 sm:inset-x-auto sm:right-3 sm:top-3">
                <ExplodeSettingsPanel
                  variant="floating"
                  settings={explodeSettings}
                  onChange={setExplodeSettings}
                  onReset={resetExplodeSettings}
                  onClose={() => setShowExplodeControls(false)}
                />
              </div>
            )}

            {/* Bottom Floating Viewport Controls */}
            <div className="no-scrollbar absolute bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-1/2 z-10 flex max-w-[calc(100%-16px)] -translate-x-1/2 flex-nowrap items-center justify-start gap-1.5 overflow-x-auto rounded-xl border border-slate-200 bg-white/95 px-2.5 py-1.5 shadow-lg sm:max-w-[calc(100%-24px)] sm:flex-wrap sm:justify-center">
              <button
                type="button"
                onClick={() => setAnimateExplode((v) => !v)}
                title={animateExplode ? t('builder.pauseTitle') : t('builder.animateTitle')}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  animateExplode
                    ? 'bg-blue-600 text-white hover:bg-blue-700'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {animateExplode ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                <span>{animateExplode ? t('builder.pause') : t('builder.animate')}</span>
              </button>
              <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-700 whitespace-nowrap">
                <span>{t('builder.explode')}</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={explode}
                  onChange={(e) => {
                    setAnimateExplode(false);
                    setExplode(Number(e.target.value));
                  }}
                  className="w-24 accent-blue-600"
                />
                <span className="w-8 font-mono text-[10px] tabular-nums text-slate-500">
                  {Math.round(explode * 100)}%
                </span>
              </label>
              <span className="h-4 w-px bg-slate-200" aria-hidden="true" />
              <button
                type="button"
                onClick={() => setShowJointLines((v) => !v)}
                title={t('builder.linesTitle')}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  showJointLines ? 'bg-amber-500 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <Link2 className="h-3 w-3" />
                <span>{t('builder.lines')}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowFasteners((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  showFasteners ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <Wrench className="h-3 w-3" />
                <span>{t('builder.fasteners')}</span>
              </button>
              <button
                type="button"
                onClick={() => setXray((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  xray ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {xray ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                <span>{t('builder.xray')}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowExplodeControls((v) => !v)}
                title={t('builder.tuneTitle')}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  showExplodeControls ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <SlidersHorizontal className="h-3 w-3" />
                <span>{t('builder.tune')}</span>
              </button>
            </div>
          </div>

          {/* Right Inspector: Part / Fasteners / BOM */}
          <aside className={`${compactPane === 'inspector' ? 'flex' : 'hidden lg:flex'} pb-safe w-full shrink-0 flex-col border-l border-slate-200 bg-white lg:w-[320px]`}>
            <div className="grid grid-cols-3 border-b border-slate-200 bg-slate-50 p-1 gap-1">
              {([
                { id: 'part', label: t('builder.tabPart'), icon: Box },
                { id: 'fasteners', label: t('builder.tabJoints', { count: spec.joints.length }), icon: Wrench },
                { id: 'bom', label: t('builder.tabBom'), icon: FileSpreadsheet },
              ] as const).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 text-[11px] font-semibold transition-colors ${
                      active ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="h-3 w-3" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="studio-scroll flex-1 overflow-y-auto p-3 space-y-3">
              {activeTab === 'part' && (
                selectedPart ? (
                  <>
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-slate-600">{t('builder.partName')}</label>
                      <StudioInput
                        value={selectedPart.name}
                        onChange={(e) => handleUpdatePart(selectedPart.id, { name: e.target.value })}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-slate-600">{t('builder.partType')}</label>
                        <StudioSelect
                          value={selectedPart.kind}
                          onChange={(e) => handleUpdatePart(selectedPart.id, { kind: e.target.value as CustomFurniturePart['kind'] })}
                        >
                          <option value="panel">{t('builder.kindPanel')}</option>
                          <option value="shelf">{t('builder.kindShelf')}</option>
                          <option value="door">{t('builder.kindDoor')}</option>
                          <option value="drawer">{t('builder.kindDrawer')}</option>
                          <option value="leg">{t('builder.kindLeg')}</option>
                          <option value="rail">{t('builder.kindRail')}</option>
                          <option value="rod">{t('builder.kindRod')}</option>
                          <option value="handle">{t('builder.kindHandle')}</option>
                        </StudioSelect>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-slate-600">{t('builder.partShape')}</label>
                        <StudioSelect
                          value={selectedPart.shape}
                          onChange={(e) => handleUpdatePart(selectedPart.id, { shape: e.target.value as 'box' | 'cylinder' })}
                        >
                          <option value="box">{t('builder.shapeBox')}</option>
                          <option value="cylinder">{t('builder.shapeCylinder')}</option>
                        </StudioSelect>
                      </div>
                    </div>

                    <div className="space-y-1.5 border-t border-slate-100 pt-2.5">
                      <div className="text-[11px] font-semibold text-slate-800">{t('builder.sizeCm')}</div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {([
                          ['width', t('builder.sizeW')],
                          ['height', t('builder.sizeH')],
                          ['depth', t('builder.sizeD')],
                        ] as const).map(([key, label]) => (
                          <div key={key} className="space-y-0.5">
                            <label className="text-[10px] text-slate-500">{label}</label>
                            <StudioInput
                              type="number"
                              min={0.5}
                              step={0.5}
                              value={selectedPart[key]}
                              onChange={(e) => handleUpdatePart(selectedPart.id, {
                                [key]: Math.max(0.5, Number(e.target.value) || 0.5),
                              })}
                              className="px-2 font-mono tabular-nums"
                            />
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5 border-t border-slate-100 pt-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-slate-800">{t('builder.posCm')}</span>
                        <button
                          type="button"
                          onClick={() => handleUpdatePart(selectedPart.id, { y: 0 })}
                          className="text-[10px] font-medium text-blue-600 hover:underline"
                        >
                          {t('builder.seatOnFloor')}
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {([
                          ['x', t('builder.posX')],
                          ['y', t('builder.posY')],
                          ['z', t('builder.posZ')],
                        ] as const).map(([key, label]) => (
                          <div key={key} className="space-y-0.5">
                            <label className="text-[10px] text-slate-500">{label}</label>
                            <StudioInput
                              type="number"
                              step={0.5}
                              value={selectedPart[key]}
                              onChange={(e) => handleUpdatePart(selectedPart.id, {
                                [key]: Number(e.target.value) || 0,
                              })}
                              className="px-2 font-mono tabular-nums"
                            />
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5 border-t border-slate-100 pt-2.5">
                      <div className="text-[11px] font-semibold text-slate-800">{t('builder.rotDeg')}</div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {([
                          ['rotX', 'X'],
                          ['rotY', 'Y'],
                          ['rotZ', 'Z'],
                        ] as const).map(([key, label]) => (
                          <div key={key} className="space-y-0.5">
                            <label className="text-[10px] text-slate-500">{label}</label>
                            <StudioInput
                              type="number"
                              step={15}
                              value={selectedPart[key] || 0}
                              onChange={(e) => handleUpdatePart(selectedPart.id, {
                                [key]: Number(e.target.value) || 0,
                              })}
                              className="px-2 font-mono tabular-nums"
                            />
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5 border-t border-slate-100 pt-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-slate-800">{t('builder.material')}</span>
                        <span className="text-[10px] text-slate-500">
                          {getPartMaterialPreset(selectedPart.materialId).name}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {PART_MATERIAL_PRESETS.map((mat) => {
                          const active = selectedPart.materialId === mat.id;
                          return (
                            <button
                              key={mat.id}
                              type="button"
                              title={`${mat.name} ($${mat.pricePerM2}/m²)`}
                              onClick={() => handleUpdatePart(selectedPart.id, {
                                materialId: mat.id,
                                color: mat.color,
                              })}
                              className={`h-7 w-7 rounded-md border transition-transform hover:scale-105 ${
                                active ? 'border-blue-600 ring-2 ring-blue-600/30 scale-105' : 'border-black/15'
                              }`}
                              style={{ backgroundColor: mat.color, opacity: mat.transparent ? 0.65 : 1 }}
                            />
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex gap-1.5 border-t border-slate-100 pt-2.5">
                      <StudioButton
                        variant="secondary"
                        size="sm"
                        className="flex-1"
                        onClick={() => handleDuplicatePart(selectedPart.id)}
                      >
                        <Copy className="h-3.5 w-3.5" />
                        <span>{t('builder.duplicate')}</span>
                      </StudioButton>
                      <StudioButton
                        variant="outline-danger"
                        size="sm"
                        className="flex-1"
                        onClick={() => handleDeletePart(selectedPart.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>{t('common.delete')}</span>
                      </StudioButton>
                    </div>
                  </>
                ) : (
                  <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/60 px-4 py-8 text-center">
                    <p className="text-xs font-medium text-slate-600">{t('builder.selectPartTitle')}</p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      {t('builder.selectPartHint')}
                    </p>
                  </div>
                )
              )}

              {activeTab === 'fasteners' && (
                <>
                  <StudioButton
                    variant="secondary"
                    size="sm"
                    className="w-full"
                    onClick={handleAutoDetectJoints}
                  >
                    <Wand2 className="h-3.5 w-3.5 text-blue-600" />
                    <span>{t('builder.autoDetectJoints')}</span>
                  </StudioButton>

                  <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 space-y-2">
                    <div className="text-[11px] font-semibold text-slate-800">{t('builder.addManualJoint')}</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <StudioSelect value={newJointA} onChange={(e) => setNewJointA(e.target.value)}>
                        {spec.parts.map((p) => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                      </StudioSelect>
                      <StudioSelect value={newJointB} onChange={(e) => setNewJointB(e.target.value)}>
                        {spec.parts.map((p) => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                      </StudioSelect>
                    </div>
                    <div className="flex gap-1.5">
                      <StudioSelect
                        value={newJointFastener}
                        onChange={(e) => setNewJointFastener(e.target.value as FastenerKind)}
                        className="flex-1"
                      >
                        {FASTENER_CATALOG.map((f) => (
                          <option key={f.id} value={f.id}>{f.shortName} ({f.spec})</option>
                        ))}
                      </StudioSelect>
                      <StudioInput
                        type="number"
                        min={1}
                        max={8}
                        value={newJointQty}
                        onChange={(e) => setNewJointQty(Number(e.target.value) || 1)}
                        className="w-14 px-2 font-mono tabular-nums"
                      />
                    </div>
                    <StudioButton
                      variant="accent"
                      size="xs"
                      className="w-full"
                      onClick={handleAddJoint}
                      disabled={spec.parts.length < 2 || newJointA === newJointB}
                    >
                      <Plus className="h-3 w-3" />
                      <span>{t('builder.connectParts')}</span>
                    </StudioButton>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-slate-800">
                      {t('builder.assignedJoints', { count: spec.joints.length })}
                    </div>
                    {spec.joints.length === 0 ? (
                      <p className="rounded-md border border-dashed border-slate-200 px-3 py-4 text-center text-[11px] text-slate-400">
                        {t('builder.noJoints')}
                      </p>
                    ) : (
                      spec.joints.map((joint) => {
                        const partA = spec.parts.find((p) => p.id === joint.partAId);
                        const partB = spec.parts.find((p) => p.id === joint.partBId);
                        const preset = getFastenerPreset(joint.fastener);
                        const isSelected = selectedJointId === joint.id;
                        return (
                          <div
                            key={joint.id}
                            onClick={() => setSelectedJointId(joint.id)}
                            className={`rounded-lg border p-2 space-y-1.5 transition-colors cursor-pointer ${
                              isSelected ? 'border-blue-500 bg-blue-50/50' : 'border-slate-200 bg-white hover:border-slate-300'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="truncate text-[10.5px] font-semibold text-slate-900">
                                  {partA?.name || t('builder.tabPart')} ↔ {partB?.name || t('builder.tabPart')}
                                </div>
                                <div className="text-[9.5px] text-slate-500">
                                  {preset.spec} · {preset.hidden ? t('builder.hidden') : t('builder.visible')} · ${(preset.unitPrice * joint.quantity).toFixed(2)}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteJoint(joint.id);
                                }}
                                className="rounded p-0.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                            <div className="flex gap-1.5">
                              <StudioSelect
                                value={joint.fastener}
                                onChange={(e) => handleUpdateJoint(joint.id, { fastener: e.target.value as FastenerKind })}
                                className="flex-1 text-[10.5px]"
                              >
                                {FASTENER_CATALOG.map((f) => (
                                  <option key={f.id} value={f.id}>{f.shortName}</option>
                                ))}
                              </StudioSelect>
                              <StudioInput
                                type="number"
                                min={1}
                                max={8}
                                value={joint.quantity}
                                onChange={(e) => handleUpdateJoint(joint.id, { quantity: Math.max(1, Math.min(8, Number(e.target.value) || 1)) })}
                                className="w-12 px-1.5 font-mono text-[10.5px] tabular-nums"
                              />
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  <div className="border-t border-slate-100 pt-2.5 space-y-1.5">
                    <div className="text-[11px] font-semibold text-slate-800">{t('builder.fastenerRef')}</div>
                    <div className="grid grid-cols-1 gap-1">
                      {FASTENER_CATALOG.map((f) => (
                        <div key={f.id} className="rounded border border-slate-100 bg-slate-50 px-2 py-1 text-[10px]">
                          <div className="flex items-center justify-between font-semibold text-slate-800">
                            <span>{f.name}</span>
                            <span className="font-mono text-slate-500">${f.unitPrice.toFixed(2)}</span>
                          </div>
                          <div className="text-slate-500">{f.spec} · {f.bestFor}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {activeTab === 'bom' && (
                <>
                  <StudioButton
                    variant="secondary"
                    size="sm"
                    className="w-full"
                    onClick={() => exportCustomBuildCSV(name, spec)}
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{t('builder.exportCsv')}</span>
                  </StudioButton>

                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 space-y-1 text-[11px]">
                    <div className="flex justify-between">
                      <span className="text-slate-600">
                        {t('builder.bomParts', { count: summary.partCount, area: summary.totalSheetAreaM2 })}
                      </span>
                      <span className="font-mono font-semibold tabular-nums">${summary.materialsCost.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">
                        {t('builder.bomFasteners', { count: summary.totalFastenerCount })}
                      </span>
                      <span className="font-mono font-semibold tabular-nums">${summary.fastenersCost.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between border-t border-slate-200 pt-1 text-xs font-bold text-slate-900">
                      <span>{t('builder.bomTotal')}</span>
                      <span className="font-mono tabular-nums">${summary.totalCost.toFixed(2)}</span>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="text-[11px] font-semibold text-slate-800">{t('builder.cutList')}</div>
                    <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                      {spec.parts.map((p) => (
                        <div key={p.id} className="flex items-center justify-between gap-2 px-2 py-1.5 text-[10.5px]">
                          <div className="min-w-0">
                            <div className="truncate font-medium text-slate-900">{p.name}</div>
                            <div className="font-mono text-[9.5px] text-slate-500">
                              {p.width}×{p.height}×{p.depth} cm · {getPartMaterialPreset(p.materialId).name}
                            </div>
                          </div>
                          <span className="font-mono font-semibold text-slate-700 tabular-nums shrink-0">
                            ${estimatePartPrice(p).toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="text-[11px] font-semibold text-slate-800">{t('builder.shoppingList')}</div>
                    {summary.fastenerRows.length === 0 ? (
                      <p className="text-[11px] text-slate-400">{t('builder.noFasteners')}</p>
                    ) : (
                      <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                        {summary.fastenerRows.map((row) => (
                          <div key={row.fastener.id} className="flex items-center justify-between gap-2 px-2 py-1.5 text-[10.5px]">
                            <div className="min-w-0">
                              <div className="truncate font-medium text-slate-900">
                                {row.fastener.name} ×{row.quantity}
                              </div>
                              <div className="text-[9.5px] text-slate-500">{row.fastener.spec}</div>
                            </div>
                            <span className="font-mono font-semibold text-slate-700 tabular-nums shrink-0">
                              ${row.subtotal.toFixed(2)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

export default CustomFurnitureBuilder;
