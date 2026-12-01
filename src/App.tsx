import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BlueprintModal } from './components/BlueprintModal';
import { DriveHud } from './components/DriveHud';
import { ExplodedCallouts, ExplodedCalloutsHandle } from './components/ExplodedCallouts';
import { GarageSelector } from './components/GarageSelector';
import { PhotoModeBar } from './components/PhotoModeBar';
import { PlateEditorModal, PlateState } from './components/PlateEditorModal';
import { CameraPresetKey, ShowroomOverlay } from './components/ShowroomOverlay';
import { TechTelemetryDrawer } from './components/TechTelemetryDrawer';
import {
  AppMode,
  CarInteractiveZone,
  DriveHandlingMode,
  DriveMapId,
  DriveTelemetry,
  GraphicsQuality,
  HoverZoneInfo,
  LicensePlateStyle,
  MinimapData,
  PhotoModeSettings,
  ShowroomEngine,
  SpeedUnit,
  StudioEnvironmentId,
  TransmissionMode,
  VehicleViewMode,
} from './engine/ShowroomEngine';
import { DEFAULT_VEHICLE_ID, getVehicleEntry } from './vehicles/registry';
import { PaintOption, TrimOption, VehicleDefinition } from './vehicles/types';

const DEFAULT_PHOTO_SETTINGS: PhotoModeSettings = {
  active: false,
  focalLengthMm: 38,
  lightAngleDeg: 0,
  exposureOffset: 0,
  bloomStrength: 0.38,
};

const DEFAULT_PLATE: PlateState = {
  region: '品川 300',
  code: '35-00',
  style: 'jdm-white',
};

function parseInitialBuildFromUrl(): {
  vehicle: VehicleDefinition;
  paint: PaintOption;
  trim: TrimOption;
  studioEnv: StudioEnvironmentId;
  airOut: boolean;
  plate: PlateState | null;
} {
  let vehicle = getVehicleEntry(DEFAULT_VEHICLE_ID).definition;
  let studioEnv: StudioEnvironmentId = 'obsidian';
  let airOut = false;
  let plate: PlateState | null = null;

  if (typeof window === 'undefined') {
    return {
      vehicle,
      paint: vehicle.paints[0],
      trim: vehicle.trims[0],
      studioEnv,
      airOut,
      plate,
    };
  }

  const raw = window.location.hash.startsWith('#')
    ? window.location.hash.slice(1)
    : window.location.search.startsWith('?')
      ? window.location.search.slice(1)
      : '';
  const params = raw ? new URLSearchParams(raw) : null;

  const carId = params?.get('car');
  if (carId) {
    const entry = getVehicleEntry(carId);
    if (entry.definition.status === 'ready') {
      vehicle = entry.definition;
    }
  }

  let paint = vehicle.paints[0];
  let trim = vehicle.trims[0];

  if (params) {
    const paintId = params.get('paint');
    const trimId = params.get('trim');
    const envId = params.get('env');
    const airParam = params.get('air');
    const plateParam = params.get('plate');

    if (paintId) {
      const found = vehicle.paints.find((p) => p.id === paintId);
      if (found) paint = found;
    }
    if (trimId) {
      const found = vehicle.trims.find((t) => t.id === trimId);
      if (found) trim = found;
    }
    if (envId === 'obsidian' || envId === 'cyclorama' || envId === 'tokyo') {
      studioEnv = envId;
    }
    if (airParam === '1' || airParam === 'true') {
      airOut = true;
    }
    if (plateParam) {
      const [reg, code, styleRaw] = plateParam.split('|');
      const style: LicensePlateStyle = styleRaw === 'show-dark' ? 'show-dark' : 'jdm-white';
      if (reg || code) {
        plate = {
          region: reg || DEFAULT_PLATE.region,
          code: code || DEFAULT_PLATE.code,
          style,
        };
      }
    }
  }

  return { vehicle, paint, trim, studioEnv, airOut, plate };
}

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
  transmissionMode: 'auto',
  driveMap: 'wangan',
  surfaceType: 'asphalt',
  cameraMode: 'chase',
  headlightsOn: true,
  topSpeedKmh: 0,
  distanceKm: 0,
  launchControlArmed: false,
  zeroToHundredSec: null,
  bestZeroToHundredSec: null,
  lapNumber: 1,
  currentLapMs: 0,
  bestLapMs: null,
  lastSectorLabel: null,
  activeDriftScore: 0,
  driftMultiplier: 1,
  totalDriftScore: 0,
  driftLostFlash: false,
  minimapX: 50,
  minimapY: 50,
  minimapHeadingDeg: 0,
};

export function App() {
  const initialBuild = useMemo(() => parseInitialBuildFromUrl(), []);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ShowroomEngine | null>(null);
  const calloutsRef = useRef<ExplodedCalloutsHandle | null>(null);

  const [mode, setMode] = useState<AppMode>('showroom');
  const [selectedVehicle, setSelectedVehicle] = useState<VehicleDefinition>(initialBuild.vehicle);
  const [selectedPaint, setSelectedPaint] = useState<PaintOption>(initialBuild.paint);
  const [selectedTrim, setSelectedTrim] = useState<TrimOption>(initialBuild.trim);
  const [garageOpen, setGarageOpen] = useState(false);
  const [loadingVehicleId, setLoadingVehicleId] = useState<string | null>(null);
  const [studioEnv, setStudioEnv] = useState<StudioEnvironmentId>(initialBuild.studioEnv);
  const [viewMode, setViewMode] = useState<VehicleViewMode>('showcase');
  const [exploded, setExploded] = useState(false);
  const [hoodOpen, setHoodOpen] = useState(false);
  const [doorsOpen, setDoorsOpen] = useState(false);
  const [airOut, setAirOut] = useState(initialBuild.airOut);
  const [isRevving, setIsRevving] = useState(false);
  const [activePreset, setActivePreset] = useState<CameraPresetKey>('hero');
  const [hoverZone, setHoverZone] = useState<HoverZoneInfo | null>(null);
  const [photoMode, setPhotoMode] = useState<PhotoModeSettings>(DEFAULT_PHOTO_SETTINGS);
  const [photoWatermark, setPhotoWatermark] = useState(true);
  const [shutterFlash, setShutterFlash] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [calloutList, setCalloutList] = useState<
    Array<{ id: string; label: string; detail: string }>
  >([]);
  const [autoRotate, setAutoRotate] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [blueprintOpen, setBlueprintOpen] = useState(false);
  const [plateModalOpen, setPlateModalOpen] = useState(false);
  const [plateCustomized, setPlateCustomized] = useState(Boolean(initialBuild.plate));
  const [plateState, setPlateState] = useState<PlateState>(initialBuild.plate ?? DEFAULT_PLATE);
  const [techDrawerOpen, setTechDrawerOpen] = useState(false);
  const [tourActive, setTourActive] = useState(false);
  const [tourCaption, setTourCaption] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [speedUnit, setSpeedUnit] = useState<SpeedUnit>('kmh');
  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQuality>('high');
  const [telemetry, setTelemetry] = useState<DriveTelemetry>(INITIAL_TELEMETRY);
  const [minimapData, setMinimapData] = useState<MinimapData | null>(null);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [webglContextLost, setWebglContextLost] = useState(false);

  const transitionLockRef = useRef(false);
  const transitionTimersRef = useRef<number[]>([]);
  const tourTimersRef = useRef<number[]>([]);
  const copyTimerRef = useRef<number | null>(null);
  const shutterTimerRef = useRef<number | null>(null);

  const clearTransitionTimers = useCallback(() => {
    for (const id of transitionTimersRef.current) {
      window.clearTimeout(id);
    }
    transitionTimersRef.current = [];
  }, []);

  const stopAutoTour = useCallback(() => {
    for (const id of tourTimersRef.current) {
      window.clearTimeout(id);
    }
    tourTimersRef.current = [];
    setTourActive(false);
    setTourCaption(null);
  }, []);

  useEffect(() => {
    return () => {
      clearTransitionTimers();
      stopAutoTour();
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      if (shutterTimerRef.current !== null) window.clearTimeout(shutterTimerRef.current);
    };
  }, [clearTransitionTimers, stopAutoTour]);

  const exitDriveMode = useCallback(() => {
    if (transitionLockRef.current) return;
    transitionLockRef.current = true;
    clearTransitionTimers();
    setIsTransitioning(true);
    const t1 = window.setTimeout(() => {
      engineRef.current?.setMode('showroom');
      setMode('showroom');
      setActivePreset('hero');
      setTelemetry((prev) => ({
        ...INITIAL_TELEMETRY,
        driveMap: prev.driveMap,
        handlingMode: prev.handlingMode,
        surfaceType: prev.driveMap === 'hakone' ? 'snow' : 'asphalt',
      }));
      const t2 = window.setTimeout(() => {
        setIsTransitioning(false);
        transitionLockRef.current = false;
      }, 260);
      transitionTimersRef.current.push(t2);
    }, 180);
    transitionTimersRef.current.push(t1);
  }, [clearTransitionTimers]);

  const enterDriveMode = useCallback(() => {
    if (transitionLockRef.current) return;
    transitionLockRef.current = true;
    clearTransitionTimers();
    setBlueprintOpen(false);
    setPlateModalOpen(false);
    setGarageOpen(false);
    setTechDrawerOpen(false);
    stopAutoTour();
    setHoverZone(null);
    setPhotoMode(DEFAULT_PHOTO_SETTINGS);
    setViewMode('showcase');
    setExploded(false);
    setHoodOpen(false);
    setDoorsOpen(false);
    setAirOut(false);
    setIsRevving(false);
    setIsTransitioning(true);
    const t1 = window.setTimeout(() => {
      engineRef.current?.setMode('drive');
      const activeMap = engineRef.current?.getDriveMap() ?? 'wangan';
      const mm = engineRef.current?.getMinimapData(activeMap) ?? null;
      setMinimapData(mm);
      setMode('drive');
      const t2 = window.setTimeout(() => {
        setIsTransitioning(false);
        transitionLockRef.current = false;
      }, 280);
      transitionTimersRef.current.push(t2);
    }, 180);
    transitionTimersRef.current.push(t1);
  }, [clearTransitionTimers]);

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

  const handleToggleAirOut = useCallback(() => {
    setAirOut((prev) => {
      const next = !prev;
      engineRef.current?.setAirOut(next);
      return next;
    });
  }, []);

  const handleRevEngine = useCallback(() => {
    engineRef.current?.revEngine();
  }, []);

  const handleCarPartClick = useCallback(
    (zone: CarInteractiveZone) => {
      if (zone === 'hood') handleToggleHood();
      else if (zone === 'doors') handleToggleDoors();
      else if (zone === 'engine') handleRevEngine();
      else if (zone === 'wheels') handleToggleAirOut();
    },
    [handleToggleHood, handleToggleDoors, handleRevEngine, handleToggleAirOut]
  );

  useEffect(() => {
    const container = viewportRef.current;
    if (!container) return;

    const engine = new ShowroomEngine(
      container,
      initialBuild.vehicle,
      initialBuild.paint,
      initialBuild.trim,
      {
        onTelemetry: (next) => setTelemetry(next),
        onExitDriveRequest: () => exitDriveMode(),
        onCalloutsFrame: (points, progress, vw, vh) => {
          calloutsRef.current?.update(points, progress, vw, vh);
        },
        onRevStateChange: (revving) => setIsRevving(revving),
        onContextLostChange: (lost) => setWebglContextLost(lost),
        onHoverZoneChange: (hover) => setHoverZone(hover),
        onCarPartClick: (zone) => handleCarPartClick(zone),
        onUserInteraction: () => stopAutoTour(),
        onVehicleReady: (callouts) => {
          setCalloutList(callouts);
          if (initialBuild.airOut) {
            engine.setAirOut(true);
          }
          if (initialBuild.plate) {
            engine.setLicensePlate(
              initialBuild.plate.region,
              initialBuild.plate.code,
              initialBuild.plate.style
            );
          }
        },
      }
    );

    if (initialBuild.studioEnv !== 'obsidian') {
      engine.setStudioEnvironment(initialBuild.studioEnv);
    }

    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [exitDriveMode, handleCarPartClick, initialBuild, stopAutoTour]);

  const handleSelectVehicle = useCallback(async (def: VehicleDefinition) => {
    if (def.status !== 'ready' || !engineRef.current) return;
    setLoadingVehicleId(def.id);
    const nextPaint = def.paints[0];
    const nextTrim = def.trims[0];
    const mounted = await engineRef.current.setVehicle(def, nextPaint, nextTrim);
    setLoadingVehicleId(null);
    if (!mounted) return;

    setSelectedVehicle(def);
    setSelectedPaint(nextPaint);
    setSelectedTrim(nextTrim);
    setViewMode('showcase');
    setExploded(false);
    setHoodOpen(false);
    setDoorsOpen(false);
    setAirOut(false);
    setActivePreset('hero');
    setGarageOpen(false);
  }, []);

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

  const handleSelectPreset = useCallback((preset: CameraPresetKey) => {
    setActivePreset(preset);
    if (preset === 'interior') {
      setExploded(false);
      engineRef.current?.setExploded(false);
    }
    engineRef.current?.setShowroomPreset(preset);
  }, []);

  const handleOpenPhotoMode = useCallback(() => {
    setBlueprintOpen(false);
    setPlateModalOpen(false);
    setGarageOpen(false);
    setTechDrawerOpen(false);
    stopAutoTour();
    setHoverZone(null);
    if (activePreset === 'interior') {
      setActivePreset('hero');
      engineRef.current?.setShowroomPreset('hero');
    }
    setPhotoMode((prev) => {
      const next: PhotoModeSettings = { ...prev, active: true };
      engineRef.current?.setPhotoMode(next);
      return next;
    });
  }, [activePreset]);

  const handleClosePhotoMode = useCallback(() => {
    setPhotoMode((prev) => {
      const next: PhotoModeSettings = { ...prev, active: false };
      engineRef.current?.setPhotoMode(next);
      return next;
    });
  }, []);

  const handleUpdatePhotoSettings = useCallback((partial: Partial<PhotoModeSettings>) => {
    setPhotoMode((prev) => {
      const next: PhotoModeSettings = { ...prev, ...partial };
      engineRef.current?.setPhotoMode(next);
      return next;
    });
  }, []);

  const handleResetPhotoSettings = useCallback(() => {
    const next: PhotoModeSettings = { ...DEFAULT_PHOTO_SETTINGS, active: true };
    setPhotoMode(next);
    engineRef.current?.setPhotoMode(next);
  }, []);

  const handleCapturePhoto = useCallback(() => {
    const powerHp = selectedTrim.specs[0]?.value ?? 650;
    const dataUrl = engineRef.current?.capturePhotoSnapshot({
      watermark: photoWatermark,
      paintName: selectedPaint.name,
      trimName: selectedTrim.name,
      powerHp,
    });
    if (!dataUrl) return;

    setShutterFlash(true);
    if (shutterTimerRef.current !== null) window.clearTimeout(shutterTimerRef.current);
    shutterTimerRef.current = window.setTimeout(() => setShutterFlash(false), 210);

    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${selectedVehicle.id}-${selectedPaint.id}-${selectedTrim.id}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }, [photoWatermark, selectedVehicle.id, selectedPaint.id, selectedPaint.name, selectedTrim]);

  const handleUpdatePlate = useCallback((next: PlateState) => {
    setPlateCustomized(true);
    setPlateState(next);
    engineRef.current?.setLicensePlate(next.region, next.code, next.style);
  }, []);

  const handleToggleAutoTour = useCallback(() => {
    if (tourActive) {
      stopAutoTour();
      return;
    }

    stopAutoTour();
    setBlueprintOpen(false);
    setGarageOpen(false);
    setPlateModalOpen(false);
    setTourActive(true);

    const schedule = (ms: number, fn: () => void) => {
      const id = window.setTimeout(fn, ms);
      tourTimersRef.current.push(id);
    };

    const eng = engineRef.current;
    if (!eng) return;

    // Stage 1 (0.0s): Hero 3/4 orbit + AirRex Bag Drop
    setTourCaption('STAGE 1/4 · AIRREX PNEUMATIC STANCE');
    setViewMode('showcase');
    eng.setViewMode('showcase');
    setExploded(false);
    eng.setExploded(false);
    setDoorsOpen(false);
    eng.setDoorsOpen(false);
    setHoodOpen(false);
    eng.setHoodOpen(false);
    setActivePreset('hero');
    eng.setShowroomPreset('hero');
    setAutoRotate(true);
    eng.setAutoRotate(true);

    schedule(550, () => {
      setAirOut(true);
      eng.setAirOut(true);
    });

    // Stage 2 (3.6s): Front 3/4 -> Open Hood -> Rev Engine with BOV flutter & exhaust flames
    schedule(3600, () => {
      setTourCaption(`STAGE 2/4 · ${selectedVehicle.identity.engineLabel.toUpperCase()} REV`);
      setActivePreset('front');
      eng.setShowroomPreset('front');
      setHoodOpen(true);
      eng.setHoodOpen(true);
    });
    schedule(4700, () => {
      eng.revEngine();
    });

    // Stage 3 (7.8s): Close Hood -> X-Ray Mechanical Telemetry Sweep
    schedule(7800, () => {
      setTourCaption('STAGE 3/4 · X-RAY MECHANICAL TELEMETRY');
      setHoodOpen(false);
      eng.setHoodOpen(false);
      setActivePreset('side');
      eng.setShowroomPreset('side');
      setViewMode('xray');
      eng.setViewMode('xray');
    });

    // Stage 4 (11.5s): Showcase Exploded Blueprint Assembly
    schedule(11500, () => {
      setTourCaption('STAGE 4/4 · EXPLODED BLUEPRINT ASSEMBLY');
      setViewMode('showcase');
      eng.setViewMode('showcase');
      setActivePreset('hero');
      eng.setShowroomPreset('hero');
      setExploded(true);
      eng.setExploded(true);
    });

    // Finale (15.6s): Reassemble & settle cleanly back to Hero
    schedule(15600, () => {
      setExploded(false);
      eng.setExploded(false);
      setAirOut(false);
      eng.setAirOut(false);
      setTourActive(false);
      setTourCaption(null);
      tourTimersRef.current = [];
    });
  }, [tourActive, stopAutoTour, selectedVehicle.identity.engineLabel]);

  const handleCopyBuildLink = useCallback(() => {
    const params = new URLSearchParams();
    params.set('car', selectedVehicle.id);
    params.set('paint', selectedPaint.id);
    params.set('trim', selectedTrim.id);
    params.set('env', studioEnv);
    if (airOut) params.set('air', '1');
    if (plateCustomized) {
      params.set('plate', `${plateState.region}|${plateState.code}|${plateState.style}`);
    }

    const hash = `#${params.toString()}`;
    const url = `${window.location.origin}${window.location.pathname}${hash}`;
    window.history.replaceState(null, '', hash);

    if (navigator.clipboard && navigator.clipboard.writeText) {
      void navigator.clipboard.writeText(url).catch(() => {});
    }

    setLinkCopied(true);
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setLinkCopied(false), 2200);
  }, [
    selectedVehicle.id,
    selectedPaint.id,
    selectedTrim.id,
    studioEnv,
    airOut,
    plateCustomized,
    plateState,
  ]);

  // Showroom keyboard shortcuts: 1-5 cameras, G garage, T tour, I tech, L plate, H hood, D doors, A air, E explode, P photo, Space rev, Esc reset
  useEffect(() => {
    if (mode !== 'showroom' || blueprintOpen || garageOpen || plateModalOpen) return;

    const presetKeys: Record<string, CameraPresetKey> = {
      Digit1: 'hero',
      Digit2: 'front',
      Digit3: 'side',
      Digit4: 'rear',
      Digit5: 'interior',
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Escape') {
        if (tourActive) {
          stopAutoTour();
          return;
        }
        if (photoMode.active) {
          handleClosePhotoMode();
          return;
        }
        if (techDrawerOpen) {
          setTechDrawerOpen(false);
          return;
        }
        if (exploded) {
          setExploded(false);
          engineRef.current?.setExploded(false);
        }
        if (activePreset !== 'hero') {
          handleSelectPreset('hero');
        }
        return;
      }

      if (e.code === 'KeyP') {
        if (photoMode.active) handleClosePhotoMode();
        else handleOpenPhotoMode();
        return;
      }

      if (photoMode.active) return;

      const preset = presetKeys[e.code];
      if (preset) {
        stopAutoTour();
        handleSelectPreset(preset);
        return;
      }
      if (e.code === 'KeyG') {
        setGarageOpen(true);
      } else if (e.code === 'KeyT') {
        handleToggleAutoTour();
      } else if (e.code === 'KeyI') {
        setTechDrawerOpen((prev) => !prev);
      } else if (e.code === 'KeyL') {
        setPlateModalOpen(true);
      } else if (e.code === 'KeyH') {
        handleToggleHood();
      } else if (e.code === 'KeyD') {
        handleToggleDoors();
      } else if (e.code === 'KeyA') {
        handleToggleAirOut();
      } else if (e.code === 'KeyE') {
        handleToggleExploded();
      } else if (e.code === 'Space') {
        if (tag === 'BUTTON') return;
        e.preventDefault();
        handleRevEngine();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    mode,
    blueprintOpen,
    garageOpen,
    plateModalOpen,
    tourActive,
    techDrawerOpen,
    photoMode.active,
    exploded,
    activePreset,
    stopAutoTour,
    handleToggleAutoTour,
    handleSelectPreset,
    handleToggleHood,
    handleToggleDoors,
    handleToggleAirOut,
    handleToggleExploded,
    handleRevEngine,
    handleOpenPhotoMode,
    handleClosePhotoMode,
  ]);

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

  const handleSelectTransmissionMode = useCallback((nextTrans: TransmissionMode) => {
    engineRef.current?.setTransmissionMode(nextTrans);
    setTelemetry((prev) => ({ ...prev, transmissionMode: nextTrans }));
  }, []);

  const handleShiftGear = useCallback((dir: 'up' | 'down') => {
    engineRef.current?.shiftGear(dir);
  }, []);

  const getEngineStats = useCallback(() => {
    return engineRef.current?.getEngineStats() ?? null;
  }, []);

  const handleSelectDriveMap = useCallback((nextMap: DriveMapId) => {
    engineRef.current?.setDriveMap(nextMap);
    const mm = engineRef.current?.getMinimapData(nextMap) ?? null;
    setMinimapData(mm);
    setTelemetry((prev) => ({
      ...prev,
      driveMap: nextMap,
      surfaceType: nextMap === 'hakone' ? 'snow' : 'asphalt',
      speedKmh: 0,
      gear: 1,
      rpm: 1050,
      lapNumber: 1,
      currentLapMs: 0,
      lastSectorLabel: null,
      activeDriftScore: 0,
      driftMultiplier: 1,
      launchControlArmed: false,
      zeroToHundredSec: null,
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
      {!photoMode.active && (
        <ExplodedCallouts
          ref={calloutsRef}
          ids={calloutList}
          isLightStudio={mode === 'showroom' && studioEnv === 'cyclorama'}
        />
      )}

      {/* Subtle Floating 3D Raycast Hover Hint Pill */}
      {mode === 'showroom' && !photoMode.active && hoverZone && (
        <div
          className={`car-hover-pill ${studioEnv === 'cyclorama' ? 'is-light-studio' : ''}`}
          style={{
            transform: `translate3d(${Math.round(hoverZone.x + 16)}px, ${Math.round(hoverZone.y - 16)}px, 0)`,
          }}
          aria-hidden="true"
        >
          <span className="car-hover-dot" />
          <span className="car-hover-kicker">CLICK</span>
          <span className="car-hover-label">{hoverZone.label}</span>
        </div>
      )}

      {/* Camera Shutter Flash on PNG Snapshot Capture */}
      <div className={`photo-shutter-flash ${shutterFlash ? 'is-flashing' : ''}`} aria-hidden="true" />

      {/* Cinematic Shutter Fade when switching Showroom <-> Drive Mode */}
      <div className={`mode-shutter ${isTransitioning ? 'is-active' : ''}`} aria-hidden="true" />

      {/* Graceful WebGL Context-Loss Recovery Banner */}
      {webglContextLost && (
        <div className="webgl-lost-banner" role="alert">
          <div className="webgl-lost-card">
            <span className="webgl-lost-title">WebGL Graphics Context Paused</span>
            <p className="webgl-lost-text">
              Your GPU temporarily reset the 3D canvas. Waiting for automatic recovery — or reload
              to reinitialize the showroom.
            </p>
            <button
              type="button"
              className="webgl-lost-btn"
              onClick={() => window.location.reload()}
            >
              Reload Showroom
            </button>
          </div>
        </div>
      )}

      {/* Showroom Configurator UI */}
      <ShowroomOverlay
        visible={mode === 'showroom' && !photoMode.active}
        selectedVehicle={selectedVehicle}
        selectedPaint={selectedPaint}
        selectedTrim={selectedTrim}
        studioEnv={studioEnv}
        viewMode={viewMode}
        graphicsQuality={graphicsQuality}
        exploded={exploded}
        hoodOpen={hoodOpen}
        doorsOpen={doorsOpen}
        airOut={airOut}
        isRevving={isRevving}
        autoRotate={autoRotate}
        activePreset={activePreset}
        linkCopied={linkCopied}
        tourActive={tourActive}
        tourCaption={tourCaption}
        techOpen={techDrawerOpen}
        onSelectPaint={handleSelectPaint}
        onSelectTrim={handleSelectTrim}
        onSelectStudioEnv={handleSelectStudioEnv}
        onSelectViewMode={handleSelectViewMode}
        onToggleGraphicsQuality={handleToggleGraphicsQuality}
        onToggleExploded={handleToggleExploded}
        onToggleHood={handleToggleHood}
        onToggleDoors={handleToggleDoors}
        onToggleAirOut={handleToggleAirOut}
        onOpenPlateEditor={() => setPlateModalOpen(true)}
        onRevEngine={handleRevEngine}
        onSelectPreset={handleSelectPreset}
        onToggleAutoRotate={handleToggleAutoRotate}
        onToggleTour={handleToggleAutoTour}
        onToggleTechDrawer={() => setTechDrawerOpen((prev) => !prev)}
        onOpenGarage={() => setGarageOpen(true)}
        onOpenPhotoMode={handleOpenPhotoMode}
        onCopyBuildLink={handleCopyBuildLink}
        onOpenBlueprint={() => setBlueprintOpen(true)}
        onEnterDrive={enterDriveMode}
      />

      {/* Live 100% Procedural WebGL Tech Telemetry Drawer */}
      <TechTelemetryDrawer
        open={mode === 'showroom' && !photoMode.active && techDrawerOpen}
        isLightStudio={studioEnv === 'cyclorama'}
        vehicle={selectedVehicle}
        getStats={getEngineStats}
        onClose={() => setTechDrawerOpen(false)}
      />

      {/* Studio Photo Mode Controls */}
      <PhotoModeBar
        visible={mode === 'showroom' && photoMode.active}
        isLightStudio={studioEnv === 'cyclorama'}
        settings={photoMode}
        watermark={photoWatermark}
        linkCopied={linkCopied}
        onUpdateSettings={handleUpdatePhotoSettings}
        onResetSettings={handleResetPhotoSettings}
        onToggleWatermark={() => setPhotoWatermark((w) => !w)}
        onCapture={handleCapturePhoto}
        onCopyBuildLink={handleCopyBuildLink}
        onClose={handleClosePhotoMode}
      />

      {/* Drive Mode Telemetry HUD */}
      <DriveHud
        visible={mode === 'drive'}
        telemetry={telemetry}
        minimapData={minimapData}
        selectedVehicle={selectedVehicle}
        selectedPaint={selectedPaint}
        selectedTrim={selectedTrim}
        speedUnit={speedUnit}
        graphicsQuality={graphicsQuality}
        muted={muted}
        onExitDrive={exitDriveMode}
        onCycleCamera={handleCycleCamera}
        onSelectHandlingMode={handleSelectHandlingMode}
        onSelectTransmissionMode={handleSelectTransmissionMode}
        onShiftGear={handleShiftGear}
        onSelectDriveMap={handleSelectDriveMap}
        onToggleSpeedUnit={handleToggleSpeedUnit}
        onToggleGraphicsQuality={handleToggleGraphicsQuality}
        onToggleHeadlights={handleToggleHeadlights}
        onToggleMute={handleToggleMute}
        onResetCar={handleResetCar}
        onVirtualControl={handleVirtualControl}
      />

      {/* Custom Japanese License Plate Studio Modal */}
      <PlateEditorModal
        open={plateModalOpen}
        plate={plateState}
        onChange={handleUpdatePlate}
        onClose={() => setPlateModalOpen(false)}
      />

      {/* Multi-Car Modular Garage Selector Modal */}
      <GarageSelector
        open={garageOpen}
        activeVehicleId={selectedVehicle.id}
        loadingVehicleId={loadingVehicleId}
        onSelectVehicle={(def) => {
          void handleSelectVehicle(def);
        }}
        onClose={() => setGarageOpen(false)}
      />

      {/* Original Blueprint Sheet Modal */}
      <BlueprintModal
        open={blueprintOpen}
        vehicle={selectedVehicle}
        onClose={() => setBlueprintOpen(false)}
      />
    </main>
  );
}

export default App;
