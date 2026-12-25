import { useEffect, useState } from 'react';
import { Box, Eye, Footprints, Glasses, Smartphone } from 'lucide-react';
import { StudioAlert, StudioButton, StudioModal } from './ui/StudioPrimitives';

interface ARVRModalProps {
  show: boolean;
  onHide: () => void;
  onEnterWalkthrough: () => void;
  onEnterXR: (mode: 'immersive-vr' | 'immersive-ar') => void;
  onExportGLB: () => void;
  onExportUSDZ: () => void;
  busyAction: '' | 'vr' | 'ar' | 'glb' | 'usdz';
  error: string;
}

function ARVRModal({
  show,
  onHide,
  onEnterWalkthrough,
  onEnterXR,
  onExportGLB,
  onExportUSDZ,
  busyAction,
  error,
}: ARVRModalProps) {
  const [xrSupport, setXrSupport] = useState({ checked: false, vr: false, ar: false });

  useEffect(() => {
    if (!show) return undefined;
    let active = true;

    const probeXR = async () => {
      const xr = typeof navigator !== 'undefined' ? navigator.xr : undefined;
      if (!xr || typeof xr.isSessionSupported !== 'function') {
        if (active) setXrSupport({ checked: true, vr: false, ar: false });
        return;
      }
      try {
        const [vr, ar] = await Promise.all([
          xr.isSessionSupported('immersive-vr').catch(() => false),
          xr.isSessionSupported('immersive-ar').catch(() => false),
        ]);
        if (active) setXrSupport({ checked: true, vr: Boolean(vr), ar: Boolean(ar) });
      } catch {
        if (active) setXrSupport({ checked: true, vr: false, ar: false });
      }
    };

    probeXR();
    return () => { active = false; };
  }, [show]);

  return (
    <StudioModal
      show={show}
      onHide={onHide}
      size="lg"
      title={
        <>
          <Glasses className="h-4 w-4 text-slate-500" />
          <span>AR &amp; VR Viewing</span>
        </>
      }
      subtitle="Step inside your designed space at true scale, launch WebXR, or export 1:1 metre-scaled 3D models."
      footer={<StudioButton variant="primary" onClick={onHide}>Close</StudioButton>}
    >
      <div className="space-y-3">
        {error && <StudioAlert variant="danger">{error}</StudioAlert>}

        <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-4 flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 max-w-lg">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
              <Footprints className="h-4 w-4 text-blue-700" />
              <span>First-Person Walkthrough</span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="font-medium text-emerald-700">All devices</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-600">
              Explore inside your room at eye level with enclosed walls and ceilings. Drag to look around, move with <strong className="font-semibold text-slate-800">WASD / Arrows</strong>, and press <strong className="font-semibold text-slate-800">Q / E</strong> to adjust height.
            </p>
          </div>
          <StudioButton variant="accent" size="md" onClick={onEnterWalkthrough}>
            <Eye className="h-3.5 w-3.5" />
            <span>Enter Walkthrough</span>
          </StudioButton>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="flex flex-col rounded-lg border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="flex items-center gap-1.5 font-semibold text-slate-900">
                <Glasses className="h-4 w-4 text-slate-500" />
                <span>WebXR Headset (VR)</span>
              </span>
              <span className={`text-[11px] font-medium ${xrSupport.vr ? 'text-emerald-700' : 'text-slate-400'}`}>
                {!xrSupport.checked ? 'Checking…' : xrSupport.vr ? 'Supported' : 'No headset'}
              </span>
            </div>
            <p className="mt-1.5 mb-3 flex-1 text-xs leading-relaxed text-slate-500">
              Immersive 1:1 VR session on WebXR headsets such as Meta Quest, Vision Pro, or PC VR browsers.
            </p>
            <StudioButton
              variant={xrSupport.vr ? 'primary' : 'secondary'}
              disabled={!xrSupport.vr || Boolean(busyAction)}
              onClick={() => onEnterXR('immersive-vr')}
            >
              {busyAction === 'vr' ? 'Starting VR…' : 'Launch VR Session'}
            </StudioButton>
          </div>

          <div className="flex flex-col rounded-lg border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="flex items-center gap-1.5 font-semibold text-slate-900">
                <Smartphone className="h-4 w-4 text-slate-500" />
                <span>WebXR Live AR</span>
              </span>
              <span className={`text-[11px] font-medium ${xrSupport.ar ? 'text-emerald-700' : 'text-slate-400'}`}>
                {!xrSupport.checked ? 'Checking…' : xrSupport.ar ? 'Supported' : 'Unavailable'}
              </span>
            </div>
            <p className="mt-1.5 mb-3 flex-1 text-xs leading-relaxed text-slate-500">
              Places your room over your camera feed at real-world metre scale on ARCore / WebXR devices.
            </p>
            <StudioButton
              variant={xrSupport.ar ? 'primary' : 'secondary'}
              disabled={!xrSupport.ar || Boolean(busyAction)}
              onClick={() => onEnterXR('immersive-ar')}
            >
              {busyAction === 'ar' ? 'Starting AR…' : 'Launch Live AR'}
            </StudioButton>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1 max-w-md">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
              <Box className="h-4 w-4 text-slate-500" />
              <span>Mobile AR Model Export (1:1 Scale)</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-500">
              Export <strong className="font-semibold text-slate-700">.USDZ</strong> for Apple AR Quick Look or <strong className="font-semibold text-slate-700">.GLB</strong> for Android Scene Viewer and external 3D tools.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <StudioButton disabled={Boolean(busyAction)} onClick={onExportUSDZ}>
              {busyAction === 'usdz' ? 'Exporting…' : 'Download .USDZ'}
            </StudioButton>
            <StudioButton disabled={Boolean(busyAction)} onClick={onExportGLB}>
              {busyAction === 'glb' ? 'Exporting…' : 'Download .GLB'}
            </StudioButton>
          </div>
        </div>
      </div>
    </StudioModal>
  );
}

export default ARVRModal;
