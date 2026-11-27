import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Compass, Layers, MapPin, RotateCcw } from 'lucide-react';
import { ECOSYSTEM_MODULES, TERRITORY_HUBS } from '../data/growthosData';
import {
  FINISH_PALETTES,
  FinishPresetId,
  GrowthCoreController,
  mountGrowthCoreScene,
} from '../three/buildGrowthCoreScene';
import { CAMERA_PRESETS, CameraPresetConfig } from '../utils/spatialMath';

interface SpatialCoreViewportProps {
  selectedHubId: string;
  onSelectHub: (hubId: string) => void;
  onJumpToMap: () => void;
}

export function SpatialCoreViewport({
  selectedHubId,
  onSelectHub,
  onJumpToMap,
}: SpatialCoreViewportProps) {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<GrowthCoreController | null>(null);
  const onSelectHubRef = useRef(onSelectHub);
  onSelectHubRef.current = onSelectHub;

  const [explodePercent, setExplodePercent] = useState(0);
  const [finish, setFinish] = useState<FinishPresetId>('obsidian-gold');
  const [cameraPreset, setCameraPreset] = useState<CameraPresetConfig['id']>('hero');
  const [selectedModuleId, setSelectedModuleId] = useState(ECOSYSTEM_MODULES[0].id);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [activeDockTab, setActiveDockTab] = useState<'architecture' | 'hubs'>('architecture');
  const [webglError, setWebglError] = useState<string | null>(null);

  // Mount Three.js scene strictly once
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const controller = mountGrowthCoreScene(mountEl, {
      onSelectModule: (moduleId) => {
        setSelectedModuleId(moduleId);
        setActiveDockTab('architecture');
      },
      onSelectHub: (hubId) => {
        onSelectHubRef.current(hubId);
        setActiveDockTab('hubs');
      },
      onWebglError: (msg) => setWebglError(msg),
    });

    controllerRef.current = controller;
    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  // Sync reactive controls to Three.js controller without tearing down the canvas
  useEffect(() => {
    controllerRef.current?.setExplodeFactor(explodePercent / 100);
  }, [explodePercent]);

  useEffect(() => {
    controllerRef.current?.setFinish(finish);
  }, [finish]);

  useEffect(() => {
    controllerRef.current?.setSelectedModule(selectedModuleId);
  }, [selectedModuleId]);

  useEffect(() => {
    controllerRef.current?.setSelectedHub(selectedHubId);
  }, [selectedHubId]);

  // Keyboard shortcut H to toggle Cinema / Zen mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleCameraPreset = (presetId: CameraPresetConfig['id']) => {
    setCameraPreset(presetId);
    controllerRef.current?.setCameraPreset(presetId);
  };

  const handleResetView = () => {
    setExplodePercent(0);
    setFinish('obsidian-gold');
    setCameraPreset('hero');
    controllerRef.current?.setExplodeFactor(0);
    controllerRef.current?.setFinish('obsidian-gold');
    controllerRef.current?.setCameraPreset('hero');
  };

  const activeModule =
    ECOSYSTEM_MODULES.find((m) => m.id === selectedModuleId) ?? ECOSYSTEM_MODULES[0];
  const activeHub =
    TERRITORY_HUBS.find((h) => h.id === selectedHubId) ?? TERRITORY_HUBS[0];

  return (
    <section
      id="spatial-core"
      aria-label="GrowthOS 3D Spatial Core"
      className="relative w-full h-[calc(100vh-5rem)] min-h-[580px] max-h-[860px] bg-obsidian border-b border-carbon overflow-hidden"
    >
      {/* Isolated WebGL Canvas Container */}
      <div
        ref={canvasMountRef}
        data-testid="spatial-core-canvas"
        data-explode={explodePercent}
        data-finish={finish}
        data-module={selectedModuleId}
        data-hub={selectedHubId}
        className="absolute inset-0 w-full h-full"
      />

      {/* Graceful fallback if WebGL is unavailable */}
      {webglError && (
        <div className="absolute inset-0 flex items-center justify-center bg-obsidian px-6 text-center z-20">
          <div className="max-w-md rounded-2xl border border-carbon bg-surface p-6">
            <h2 className="font-display text-lg font-bold text-ivory">
              Interactive 3D Preview Unavailable
            </h2>
            <p className="mt-2 text-sm text-sand">{webglError}</p>
            <button
              type="button"
              onClick={onJumpToMap}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gold px-4 py-2 text-xs font-semibold text-black hover:bg-gold-hover transition-colors"
            >
              Open Live Territory Map
            </button>
          </div>
        </div>
      )}

      {/* Minimal Top-Left Editorial Title Overlay (No pulsing dots, unobstructed center) */}
      <div className="pointer-events-none absolute top-5 left-5 sm:top-7 sm:left-8 z-10 max-w-md">
        <p className="text-xs font-medium text-gold tracking-wide">
          GrowthOS Spatial Component · 03
        </p>
        <h1 className="mt-1 font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-ivory leading-[1.1] [text-wrap:balance]">
          One Intelligent OS. <span className="gold-text">Now in 3D.</span>
        </h1>
        <p className="hidden sm:block mt-2 text-xs sm:text-sm text-sand leading-relaxed max-w-sm">
          Orbit the 7-module architecture, inspect exploded tiers, or select an Indian hub on the base deck to load live Google Maps leads below.
        </p>
      </div>

      {/* Collapsible Bottom-Center Control Dock (Solid rgba surface, NO backdrop-filter over WebGL) */}
      <div className="pointer-events-none absolute inset-x-0 bottom-4 sm:bottom-5 z-20 flex flex-col items-center px-3 sm:px-6">
        <button
          type="button"
          onClick={() => setDockCollapsed((prev) => !prev)}
          aria-expanded={!dockCollapsed}
          aria-controls="spatial-control-dock"
          className="pointer-events-auto mb-2 inline-flex items-center gap-1.5 rounded-t-xl rounded-b-lg border border-carbon bg-[#141414]/95 px-3.5 py-1.5 text-xs font-medium text-ivory hover:border-gold/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5 text-gold" aria-hidden="true" />
              <span>Show Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5 text-gold" aria-hidden="true" />
              <span>Hide Controls</span>
            </>
          )}
        </button>

        <div
          id="spatial-control-dock"
          className={`pointer-events-auto w-full max-w-[1080px] rounded-2xl border border-carbon bg-[#121212]/95 px-4 py-3 sm:px-5 sm:py-3.5 shadow-[0_24px_60px_-15px_rgba(0,0,0,0.92)] transition-all duration-300 ${
            dockCollapsed
              ? 'translate-y-[120%] opacity-0 pointer-events-none max-h-0 py-0 overflow-hidden border-transparent'
              : 'translate-y-0 opacity-100'
          }`}
        >
          {/* Row 1: Primary 3D Controls (Explode Slider | Finishes | Camera Presets | Reset) */}
          <div className="flex flex-wrap lg:flex-nowrap items-center justify-between gap-2.5 sm:gap-3 pb-2.5 border-b border-carbon/90">
            {/* Exploded View Slider */}
            <div className="flex items-center gap-2.5 min-w-[160px] flex-1 max-w-[215px]">
              <label
                htmlFor="explode-slider"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-sand whitespace-nowrap shrink-0"
              >
                <Layers className="w-3.5 h-3.5 text-gold" aria-hidden="true" />
                <span>Explode</span>
              </label>
              <input
                id="explode-slider"
                type="range"
                min={0}
                max={100}
                step={1}
                value={explodePercent}
                onChange={(e) => setExplodePercent(Number(e.target.value))}
                aria-label="Exploded architecture separation"
                className="growthos-slider w-full"
              />
              <span className="font-mono text-xs tabular-nums text-ivory w-9 text-right shrink-0">
                {explodePercent}%
              </span>
            </div>

            {/* Finish Swatches */}
            <div className="flex items-center gap-2" role="group" aria-label="Material finish">
              {(Object.keys(FINISH_PALETTES) as FinishPresetId[]).map((presetId) => {
                const item = FINISH_PALETTES[presetId];
                const isActive = finish === presetId;
                return (
                  <button
                    key={presetId}
                    type="button"
                    onClick={() => setFinish(presetId)}
                    aria-pressed={isActive}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                      isActive
                        ? 'bg-[#22221d] border-gold text-ivory'
                        : 'bg-obsidian border-carbon text-sand hover:text-ivory hover:border-sand/40'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.swatchHex }}
                      aria-hidden="true"
                    />
                    <span className="hidden sm:inline">{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Camera Views + Reset */}
            <div className="flex items-center gap-1.5 max-w-full overflow-x-auto pb-0.5 lg:pb-0" role="group" aria-label="Camera presets">
              {(Object.keys(CAMERA_PRESETS) as CameraPresetConfig['id'][]).map((presetKey) => {
                const preset = CAMERA_PRESETS[presetKey];
                const isActive = cameraPreset === presetKey;
                return (
                  <button
                    key={presetKey}
                    type="button"
                    onClick={() => handleCameraPreset(presetKey)}
                    aria-pressed={isActive}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-gold text-black font-semibold'
                        : 'bg-obsidian text-sand hover:text-ivory border border-carbon'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={handleResetView}
                aria-label="Reset 3D view"
                title="Reset 3D view"
                className="inline-flex items-center justify-center rounded-lg border border-carbon bg-obsidian p-1.5 text-sand hover:text-ivory hover:border-gold/60 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Row 2: Active Inspection Strip (Switch between 7 Modules or 6 Synced Territory Hubs) */}
          <div className="mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <div className="inline-flex rounded-lg bg-obsidian p-0.5 border border-carbon shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveDockTab('architecture')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    activeDockTab === 'architecture'
                      ? 'bg-[#23231e] text-gold'
                      : 'text-sand hover:text-ivory'
                  }`}
                >
                  <Compass className="w-3 h-3" aria-hidden="true" />
                  <span>Modules</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveDockTab('hubs')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    activeDockTab === 'hubs'
                      ? 'bg-[#23231e] text-gold'
                      : 'text-sand hover:text-ivory'
                  }`}
                >
                  <MapPin className="w-3 h-3" aria-hidden="true" />
                  <span>India Hubs</span>
                </button>
              </div>

              {activeDockTab === 'architecture' ? (
                <div className="min-w-0 truncate text-xs text-sand">
                  <span className="font-semibold text-ivory">{activeModule.name}</span>
                  <span className="mx-1.5 text-carbon">·</span>
                  <span className="hidden md:inline">{activeModule.summary}</span>
                  <span className="md:hidden">{activeModule.category}</span>
                </div>
              ) : (
                <div className="min-w-0 truncate text-xs text-sand">
                  <span className="font-semibold text-ivory">
                    {activeHub.city}, {activeHub.state}
                  </span>
                  <span className="hidden xl:inline mx-1.5 text-carbon">·</span>
                  <span className="hidden xl:inline">{activeHub.regionLabel}</span>
                </div>
              )}
            </div>

            {activeDockTab === 'architecture' ? (
              <div className="flex items-center gap-1 overflow-x-auto pb-0.5 sm:pb-0 shrink-0">
                {ECOSYSTEM_MODULES.map((mod) => {
                  const active = mod.id === selectedModuleId;
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => setSelectedModuleId(mod.id)}
                      aria-label={`Inspect ${mod.name}`}
                      className={`rounded-md px-2 py-1 text-[11px] font-mono tabular-nums transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-gold text-black font-semibold'
                          : 'bg-obsidian text-sand hover:text-ivory border border-carbon'
                      }`}
                    >
                      {mod.no}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0 shrink-0">
                {TERRITORY_HUBS.map((hub) => {
                  const active = hub.id === selectedHubId;
                  return (
                    <button
                      key={hub.id}
                      type="button"
                      onClick={() => onSelectHub(hub.id)}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-gold text-black font-semibold'
                          : 'bg-obsidian text-sand hover:text-ivory border border-carbon'
                      }`}
                    >
                      {hub.city}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={onJumpToMap}
                  className="rounded-md border border-emerald/50 bg-emerald/15 px-2.5 py-1 text-[11px] font-semibold text-emerald hover:bg-emerald hover:text-black transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Open Map
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
