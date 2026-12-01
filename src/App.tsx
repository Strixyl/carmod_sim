import { useCallback, useEffect, useRef, useState } from 'react';
import { BlueprintModal } from './components/BlueprintModal';
import { DriveHud } from './components/DriveHud';
import { ExplodedCallouts, ExplodedCalloutsHandle } from './components/ExplodedCallouts';
import { CameraPresetKey, ShowroomOverlay } from './components/ShowroomOverlay';
import { PAINT_OPTIONS, PaintOption, TRIM_OPTIONS, TrimOption } from './data/vehicleConfig';
import {
  AppMode,
  DriveHandlingMode,
  DriveMapId,
  DriveTelemetry,
  GraphicsQuality,
  ShowroomEngine,
  SpeedUnit,
  StudioEnvironmentId,
  VehicleViewMode,
} from './engine/ShowroomEngine';

const INITIAL_TELEMETRY: DriveTelemetry = {
  speedKmh: 0,
  rpm: 1050,
  gear: 1,
  boostPsi: 0,
  isBoosting: false,
  isDrifting: false,
  isRevLimiting: false,
  awdFrontPct: 10,
  handlingMode: 'track',
  driveMap: 'wangan',
  surfaceType: 'asphalt',
  cameraMode: 'chase',
  headlightsOn: true,
  topSpeedKmh: 0,
  distanceKm: 0,
};

export function App() {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ShowroomEngine | null>(null);
  const calloutsRef = useRef<ExplodedCalloutsHandle | null>(null);

  const [mode, setMode] = useState<AppMode>('showroom');
  const [selectedPaint, setSelectedPaint] = useState<PaintOption>(PAINT_OPTIONS[0]);
  const [selectedTrim, setSelectedTrim] = useState<TrimOption>(TRIM_OPTIONS[0]);
  const [studioEnv, setStudioEnv] = useState<StudioEnvironmentId>('obsidian');
  const [viewMode, setViewMode] = useState<VehicleViewMode>('showcase');
  const [exploded, setExploded] = useState(false);
  const [hoodOpen, setHoodOpen] = useState(false);
  const [doorsOpen, setDoorsOpen] = useState(false);
  const [isRevving, setIsRevving] = useState(false);
  const [activePreset, setActivePreset] = useState<CameraPresetKey>('hero');
  const [calloutList, setCalloutList] = useState<
    Array<{ id: string; label: string; detail: string }>
  >([]);
  const [autoRotate, setAutoRotate] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [blueprintOpen, setBlueprintOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [speedUnit, setSpeedUnit] = useState<SpeedUnit>('kmh');
  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQuality>('high');
  const [telemetry, setTelemetry] = useState<DriveTelemetry>(INITIAL_TELEMETRY);
  const [isTransitioning, setIsTransitioning] = useState(false);

  const exitDriveMode = useCallback(() => {
    setIsTransitioning(true);
    window.setTimeout(() => {
      engineRef.current?.setMode('showroom');
      setMode('showroom');
      setActivePreset('hero');
      setTelemetry((prev) => ({
        ...INITIAL_TELEMETRY,
        driveMap: prev.driveMap,
        handlingMode: prev.handlingMode,
        surfaceType: prev.driveMap === 'hakone' ? 'snow' : 'asphalt',
      }));
      window.setTimeout(() => setIsTransitioning(false), 260);
    }, 180);
  }, []);

  const enterDriveMode = useCallback(() => {
    setBlueprintOpen(false);
    setViewMode('showcase');
    setExploded(false);
    setHoodOpen(false);
    setDoorsOpen(false);
    setIsRevving(false);
    setIsTransitioning(true);
    window.setTimeout(() => {
      engineRef.current?.setMode('drive');
      setMode('drive');
      window.setTimeout(() => setIsTransitioning(false), 280);
    }, 180);
  }, []);

  useEffect(() => {
    const container = viewportRef.current;
    if (!container) return;

    const engine = new ShowroomEngine(container, PAINT_OPTIONS[0], TRIM_OPTIONS[0], {
      onTelemetry: (next) => setTelemetry(next),
      onExitDriveRequest: () => exitDriveMode(),
      onCalloutsFrame: (points, progress, vw, vh) => {
        calloutsRef.current?.update(points, progress, vw, vh);
      },
      onRevStateChange: (revving) => setIsRevving(revving),
    });
    engineRef.current = engine;
    setCalloutList(engine.getCalloutMetadata());

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [exitDriveMode]);

  const handleSelectPaint = useCallback((paint: PaintOption) => {
    setSelectedPaint(paint);
    engineRef.current?.setPaint(paint);
  }, []);

  const handleSelectTrim = useCallback((trim: TrimOption) => {
    setSelectedTrim(trim);
    engineRef.current?.setTrim(trim);
  }, []);

  const handleSelectStudioEnv = useCallback((env: StudioEnvironmentId) => {
    setStudioEnv(env);
    engineRef.current?.setStudioEnvironment(env);
  }, []);

  const handleSelectViewMode = useCallback((nextMode: VehicleViewMode) => {
    setViewMode(nextMode);
    engineRef.current?.setViewMode(nextMode);
  }, []);

  const handleToggleExploded = useCallback(() => {
    setExploded((prev) => {
      const next = !prev;
      if (next && activePreset === 'interior') {
        setActivePreset('hero');
      }
      engineRef.current?.setExploded(next);
      return next;
    });
  }, [activePreset]);

  const handleToggleHood = useCallback(() => {
    setHoodOpen((prev) => {
      const next = !prev;
      engineRef.current?.setHoodOpen(next);
      return next;
    });
  }, []);

  const handleToggleDoors = useCallback(() => {
    setDoorsOpen((prev) => {
      const next = !prev;
      engineRef.current?.setDoorsOpen(next);
      return next;
    });
  }, []);

  const handleRevEngine = useCallback(() => {
    engineRef.current?.revEngine();
  }, []);

  const handleSelectPreset = useCallback((preset: CameraPresetKey) => {
    setActivePreset(preset);
    if (preset === 'interior') {
      setExploded(false);
      engineRef.current?.setExploded(false);
    }
    engineRef.current?.setShowroomPreset(preset);
  }, []);

  const handleToggleAutoRotate = useCallback(() => {
    setAutoRotate((prev) => {
      const next = !prev;
      engineRef.current?.setAutoRotate(next);
      return next;
    });
  }, []);

  const handleCycleCamera = useCallback(() => {
    const nextCam = engineRef.current?.cycleDriveCamera();
    if (nextCam) {
      setTelemetry((prev) => ({ ...prev, cameraMode: nextCam }));
    }
  }, []);

  const handleSelectHandlingMode = useCallback((nextHandling: DriveHandlingMode) => {
    engineRef.current?.setHandlingMode(nextHandling);
    setTelemetry((prev) => ({ ...prev, handlingMode: nextHandling }));
  }, []);

  const handleSelectDriveMap = useCallback((nextMap: DriveMapId) => {
    engineRef.current?.setDriveMap(nextMap);
    setTelemetry((prev) => ({
      ...prev,
      driveMap: nextMap,
      surfaceType: nextMap === 'hakone' ? 'snow' : 'asphalt',
      speedKmh: 0,
      gear: 1,
      rpm: 1050,
    }));
  }, []);

  const handleToggleSpeedUnit = useCallback(() => {
    setSpeedUnit((prev) => {
      const next: SpeedUnit = prev === 'kmh' ? 'mph' : 'kmh';
      engineRef.current?.setSpeedUnit(next);
      return next;
    });
  }, []);

  const handleToggleGraphicsQuality = useCallback(() => {
    setGraphicsQuality((prev) => {
      const next: GraphicsQuality = prev === 'high' ? 'performance' : 'high';
      engineRef.current?.setGraphicsQuality(next);
      return next;
    });
  }, []);

  const handleToggleHeadlights = useCallback(() => {
    const nextLights = engineRef.current?.toggleHeadlights();
    if (typeof nextLights === 'boolean') {
      setTelemetry((prev) => ({ ...prev, headlightsOn: nextLights }));
    }
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      engineRef.current?.setAudioMuted(next);
      return next;
    });
  }, []);

  const handleResetCar = useCallback(() => {
    engineRef.current?.resetCarPosition();
  }, []);

  const handleVirtualControl = useCallback(
    (
      control: 'forward' | 'backward' | 'left' | 'right' | 'drift' | 'boost',
      active: boolean
    ) => {
      engineRef.current?.setVirtualInput(control, active);
    },
    []
  );

  return (
    <main className="app-shell">
      {/* Full-Viewport Interactive 3D WebGL Stage */}
      <div
        ref={viewportRef}
        className={`canvas-stage ${mode === 'showroom' ? 'is-orbitable' : ''}`}
        aria-label="Interactive 3D Nissan GT-R R35 LB-WORKS showcase"
      />

      {/* Subtle Vignette for Editorial Contrast without Mudding the Car */}
      <div
        className={`studio-vignette ${mode === 'drive' ? 'is-drive' : ''} ${
          mode === 'showroom' && studioEnv === 'cyclorama' ? 'is-light-studio' : ''
        }`}
        aria-hidden="true"
      />

      {/* 3D-Projected Exploded View Blueprint Callouts & SVG Leader Lines */}
      <ExplodedCallouts
        ref={calloutsRef}
        ids={calloutList}
        isLightStudio={mode === 'showroom' && studioEnv === 'cyclorama'}
      />

      {/* Cinematic Shutter Fade when switching Showroom <-> Drive Mode */}
      <div className={`mode-shutter ${isTransitioning ? 'is-active' : ''}`} aria-hidden="true" />

      {/* Showroom Configurator UI */}
      <ShowroomOverlay
        visible={mode === 'showroom'}
        selectedPaint={selectedPaint}
        selectedTrim={selectedTrim}
        studioEnv={studioEnv}
        viewMode={viewMode}
        graphicsQuality={graphicsQuality}
        exploded={exploded}
        hoodOpen={hoodOpen}
        doorsOpen={doorsOpen}
        isRevving={isRevving}
        autoRotate={autoRotate}
        activePreset={activePreset}
        onSelectPaint={handleSelectPaint}
        onSelectTrim={handleSelectTrim}
        onSelectStudioEnv={handleSelectStudioEnv}
        onSelectViewMode={handleSelectViewMode}
        onToggleGraphicsQuality={handleToggleGraphicsQuality}
        onToggleExploded={handleToggleExploded}
        onToggleHood={handleToggleHood}
        onToggleDoors={handleToggleDoors}
        onRevEngine={handleRevEngine}
        onSelectPreset={handleSelectPreset}
        onToggleAutoRotate={handleToggleAutoRotate}
        onOpenBlueprint={() => setBlueprintOpen(true)}
        onEnterDrive={enterDriveMode}
      />

      {/* Drive Mode Telemetry HUD */}
      <DriveHud
        visible={mode === 'drive'}
        telemetry={telemetry}
        selectedPaint={selectedPaint}
        selectedTrim={selectedTrim}
        speedUnit={speedUnit}
        graphicsQuality={graphicsQuality}
        muted={muted}
        onExitDrive={exitDriveMode}
        onCycleCamera={handleCycleCamera}
        onSelectHandlingMode={handleSelectHandlingMode}
        onSelectDriveMap={handleSelectDriveMap}
        onToggleSpeedUnit={handleToggleSpeedUnit}
        onToggleGraphicsQuality={handleToggleGraphicsQuality}
        onToggleHeadlights={handleToggleHeadlights}
        onToggleMute={handleToggleMute}
        onResetCar={handleResetCar}
        onVirtualControl={handleVirtualControl}
      />

      {/* Original Blueprint Sheet Modal */}
      <BlueprintModal open={blueprintOpen} onClose={() => setBlueprintOpen(false)} />
    </main>
  );
}

export default App;
