import {
  ArrowRight,
  ArrowsDownUp,
  Blueprint,
  Camera,
  Car,
  CarProfile,
  Check,
  CloudRain,
  Code,
  Cube,
  DoorOpen,
  Eye,
  FilmSlate,
  Flame,
  IdentificationCard,
  Lightning,
  LinkSimple,
  MoonStars,
  Pause,
  Play,
  Polygon,
  Sparkle,
  Stack,
  SteeringWheel,
  Sun,
} from '@phosphor-icons/react';
import {
  GraphicsQuality,
  ShowroomPresetKey,
  StudioEnvironmentId,
  VehicleViewMode,
} from '../engine/ShowroomEngine';
import {
  formatCurrency,
  PaintOption,
  TrimOption,
  VehicleDefinition,
} from '../vehicles/types';
import { AnimatedNumber } from './AnimatedNumber';

export type CameraPresetKey = ShowroomPresetKey;

interface ShowroomOverlayProps {
  visible: boolean;
  selectedVehicle: VehicleDefinition;
  selectedPaint: PaintOption;
  selectedTrim: TrimOption;
  studioEnv: StudioEnvironmentId;
  viewMode: VehicleViewMode;
  graphicsQuality: GraphicsQuality;
  exploded: boolean;
  hoodOpen: boolean;
  doorsOpen: boolean;
  airOut: boolean;
  isRevving: boolean;
  autoRotate: boolean;
  activePreset: CameraPresetKey;
  linkCopied: boolean;
  tourActive: boolean;
  tourCaption: string | null;
  techOpen: boolean;
  onSelectPaint: (paint: PaintOption) => void;
  onSelectTrim: (trim: TrimOption) => void;
  onSelectStudioEnv: (env: StudioEnvironmentId) => void;
  onSelectViewMode: (mode: VehicleViewMode) => void;
  onToggleGraphicsQuality: () => void;
  onToggleExploded: () => void;
  onToggleHood: () => void;
  onToggleDoors: () => void;
  onToggleAirOut: () => void;
  onOpenPlateEditor: () => void;
  onRevEngine: () => void;
  onSelectPreset: (preset: CameraPresetKey) => void;
  onToggleAutoRotate: () => void;
  onToggleTour: () => void;
  onToggleTechDrawer: () => void;
  onOpenGarage: () => void;
  onOpenPhotoMode: () => void;
  onCopyBuildLink: () => void;
  onOpenBlueprint: () => void;
  onEnterDrive: () => void;
}

const VIEW_MODES: Array<{ id: VehicleViewMode; label: string }> = [
  { id: 'showcase', label: 'Showcase' },
  { id: 'wireframe', label: 'Wireframe' },
  { id: 'xray', label: 'X-Ray' },
];

const CAMERA_VIEWS: Array<{ key: CameraPresetKey; label: string }> = [
  { key: 'hero', label: '3/4' },
  { key: 'front', label: 'Front' },
  { key: 'side', label: 'Profile' },
  { key: 'rear', label: 'Rear' },
  { key: 'interior', label: 'Interior' },
];

const STUDIO_ENV_OPTIONS: Array<{
  id: StudioEnvironmentId;
  label: string;
  shortLabel: string;
}> = [
  { id: 'obsidian', label: 'Obsidian Studio', shortLabel: 'Obsidian' },
  { id: 'cyclorama', label: 'White Cyclorama', shortLabel: 'Cyclorama' },
  { id: 'tokyo', label: 'Wet Tokyo Night', shortLabel: 'Tokyo' },
];

const XRAY_LEGEND = [
  { label: 'Engine & Turbos', color: '#ff7a1a' },
  { label: 'Suspension & Brakes', color: '#f5b324' },
  { label: 'Drivetrain & Frame', color: '#60a5fa' },
  { label: 'Electrical & Cooling', color: '#22d3ee' },
];

export function ShowroomOverlay({
  visible,
  selectedVehicle,
  selectedPaint,
  selectedTrim,
  studioEnv,
  viewMode,
  graphicsQuality,
  exploded,
  hoodOpen,
  doorsOpen,
  airOut,
  isRevving,
  autoRotate,
  activePreset,
  linkCopied,
  tourActive,
  tourCaption,
  techOpen,
  onSelectPaint,
  onSelectTrim,
  onSelectStudioEnv,
  onSelectViewMode,
  onToggleGraphicsQuality,
  onToggleExploded,
  onToggleHood,
  onToggleDoors,
  onToggleAirOut,
  onOpenPlateEditor,
  onRevEngine,
  onSelectPreset,
  onToggleAutoRotate,
  onToggleTour,
  onToggleTechDrawer,
  onOpenGarage,
  onOpenPhotoMode,
  onCopyBuildLink,
  onOpenBlueprint,
  onEnterDrive,
}: ShowroomOverlayProps) {
  const isLightStudio = studioEnv === 'cyclorama';
  const identity = selectedVehicle.identity;

  const renderEnvIcon = (id: StudioEnvironmentId) => {
    if (id === 'obsidian') return <MoonStars size={14} weight="regular" aria-hidden="true" />;
    if (id === 'cyclorama') return <Sun size={14} weight="regular" aria-hidden="true" />;
    return <CloudRain size={14} weight="regular" aria-hidden="true" />;
  };

  const renderModeIcon = (id: VehicleViewMode) => {
    if (id === 'showcase') return <Sparkle size={14} weight="regular" aria-hidden="true" />;
    if (id === 'wireframe') return <Polygon size={14} weight="regular" aria-hidden="true" />;
    return <Eye size={14} weight="regular" aria-hidden="true" />;
  };

  return (
    <div
      className={`showroom-overlay ${visible ? 'is-visible' : 'is-hidden'} ${
        isLightStudio ? 'is-light-studio' : ''
      }`}
      aria-hidden={!visible}
    >
      {/* Top Minimal Architectural Bar */}
      <header className="top-bar">
        <div className="studio-mark">
          <span className="studio-mark-dot" aria-hidden="true" />
          <span>LB★PERFORMANCE</span>
          <span className="studio-mark-sep" aria-hidden="true">/</span>
          <span className="studio-mark-muted">TOKYO STUDIO</span>
        </div>

        <div className="top-center-controls">
          {/* 3-Option Inspection View Mode Switcher (Showcase | Wireframe | X-Ray) */}
          <div className="view-mode-switcher" role="radiogroup" aria-label="Inspection view mode">
            {VIEW_MODES.map((m) => {
              const isSelected = m.id === viewMode;
              return (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  className={`view-mode-pill ${isSelected ? 'is-active' : ''}`}
                  onClick={() => onSelectViewMode(m.id)}
                >
                  {renderModeIcon(m.id)}
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>

          {/* 3-Option Studio Environment Switcher */}
          <div
            className="studio-env-switcher"
            role="radiogroup"
            aria-label="Studio lighting environment"
          >
            {STUDIO_ENV_OPTIONS.map((env) => {
              const isSelected = env.id === studioEnv;
              return (
                <button
                  key={env.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  aria-label={env.label}
                  title={env.label}
                  className={`studio-env-pill ${isSelected ? 'is-active' : ''}`}
                  onClick={() => onSelectStudioEnv(env.id)}
                >
                  {renderEnvIcon(env.id)}
                  <span className="studio-env-full">{env.label}</span>
                  <span className="studio-env-short">{env.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="top-actions">
          <button
            type="button"
            className="utility-btn is-garage-btn"
            onClick={onOpenGarage}
            aria-label="Open multi-car garage"
            title="Switch vehicle / browse garage roster (G)"
          >
            <Car size={15} weight="regular" aria-hidden="true" />
            <span className="utility-btn-label">Garage</span>
          </button>

          <button
            type="button"
            className={`utility-btn ${tourActive ? 'is-active-toggle' : ''}`}
            onClick={onToggleTour}
            aria-pressed={tourActive}
            aria-label={tourActive ? 'Stop cinematic auto-tour' : 'Play 16-second cinematic auto-tour'}
            title="1-click 16s Cinematic Auto-Tour showcase reel (T)"
          >
            <FilmSlate size={15} weight={tourActive ? 'fill' : 'regular'} aria-hidden="true" />
            <span className="utility-btn-label">{tourActive ? 'Stop' : 'Tour'}</span>
          </button>

          <button
            type="button"
            className={`utility-btn ${exploded ? 'is-active-toggle' : ''}`}
            onClick={onToggleExploded}
            aria-pressed={exploded}
            aria-label={exploded ? 'Reassemble vehicle' : 'Show exploded blueprint view'}
            title="Exploded blueprint assembly view"
          >
            <Stack size={15} weight={exploded ? 'fill' : 'regular'} aria-hidden="true" />
            <span className="utility-btn-label">{exploded ? 'Reassemble' : 'Explode'}</span>
          </button>

          <button
            type="button"
            className="utility-btn"
            onClick={onToggleAutoRotate}
            aria-label={autoRotate ? 'Pause turntable rotation' : 'Resume turntable rotation'}
            aria-pressed={autoRotate}
            title={autoRotate ? 'Pause rotation' : 'Auto-rotate'}
          >
            {autoRotate ? (
              <Pause size={15} weight="regular" aria-hidden="true" />
            ) : (
              <Play size={15} weight="fill" aria-hidden="true" />
            )}
            <span className="utility-btn-label">{autoRotate ? 'Orbit' : 'Paused'}</span>
          </button>

          <button
            type="button"
            className={`utility-btn ${graphicsQuality === 'performance' ? 'is-active-toggle' : ''}`}
            onClick={onToggleGraphicsQuality}
            aria-label={`Switch graphics preset from ${graphicsQuality === 'high' ? 'High' : 'Performance'}`}
            title={
              graphicsQuality === 'high'
                ? 'Graphics: High (MSAA + GTAO + Bloom) — click for Performance'
                : 'Graphics: Performance (Fast 60 FPS) — click for High'
            }
          >
            <Lightning
              size={15}
              weight={graphicsQuality === 'performance' ? 'fill' : 'regular'}
              aria-hidden="true"
            />
            <span className="utility-btn-label">
              {graphicsQuality === 'high' ? 'High' : 'Perf'}
            </span>
          </button>

          <button
            type="button"
            className="utility-btn"
            onClick={onOpenPhotoMode}
            aria-label="Open Studio Photo Mode"
            title="Studio Photo Mode — lens, light rig & PNG export (P)"
          >
            <Camera size={15} weight="regular" aria-hidden="true" />
            <span className="utility-btn-label">Photo</span>
          </button>

          <button
            type="button"
            className={`utility-btn ${linkCopied ? 'is-active-toggle' : ''}`}
            onClick={onCopyBuildLink}
            aria-label="Copy shareable build link"
            title="Copy shareable link for this exact GT-R build"
          >
            {linkCopied ? (
              <Check size={15} weight="bold" aria-hidden="true" />
            ) : (
              <LinkSimple size={15} weight="regular" aria-hidden="true" />
            )}
            <span className="utility-btn-label">{linkCopied ? 'Copied' : 'Share'}</span>
          </button>

          <button
            type="button"
            className={`utility-btn ${techOpen ? 'is-active-toggle' : ''}`}
            onClick={onToggleTechDrawer}
            aria-pressed={techOpen}
            aria-label="Toggle 100% procedural engine tech telemetry"
            title="Live FPS, draw calls & 100% Procedural engine stats (I)"
          >
            <Code size={15} weight="bold" aria-hidden="true" />
            <span className="utility-btn-label">Tech</span>
          </button>

          {identity.blueprintUrl && (
            <button
              type="button"
              className="utility-btn"
              onClick={onOpenBlueprint}
              aria-label="Open original technical blueprint sheet"
            >
              <Blueprint size={16} weight="regular" aria-hidden="true" />
              <span className="utility-btn-label">Blueprint</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Split Editorial Layer: Left Title + Right Animated 4-Spec Rail */}
      <div className={`editorial-layer ${exploded ? 'is-dimmed-for-explode' : ''}`}>
        {/* Left: Monumental Vehicle Name + Short Line */}
        <section className="hero-identity" aria-label="Vehicle overview">
          <div className="hero-eyebrow">
            <span className="hero-eyebrow-accent" aria-hidden="true" />
            <span>{identity.edition}</span>
            <span className="hero-eyebrow-divider" aria-hidden="true">·</span>
            <span>{identity.category}</span>
          </div>

          <h1 className="hero-title">
            <span className="hero-brand">{identity.brand}</span>
            <span className="hero-model">{identity.model}</span>
          </h1>

          <p className="hero-tagline">{identity.subtitle}</p>

          <div className="hero-chassis-meta">{identity.chassisCode}</div>
        </section>

        {/* Right: 4 Key Specs Counting Up on Page Load */}
        <aside className="specs-rail" aria-label="Key performance specifications">
          {selectedTrim.specs.map((spec, idx) => (
            <div key={spec.id} className="spec-item">
              <div className="spec-value-row">
                <span className="spec-number">
                  <AnimatedNumber
                    value={spec.value}
                    decimals={spec.decimals}
                    durationMs={1250}
                    delayMs={120 + idx * 95}
                  />
                  {spec.suffix ?? ''}
                </span>
                <span className="spec-unit">{spec.unit}</span>
              </div>
              <span className="spec-label">{spec.label}</span>
            </div>
          ))}
        </aside>
      </div>

      {/* Minimal Corner X-Ray Legend (visible ONLY in X-Ray mode) */}
      {viewMode === 'xray' && (
        <div className="xray-legend" role="status" aria-label="X-Ray mechanical color key">
          <span className="xray-legend-title">X-RAY TELEMETRY</span>
          <div className="xray-legend-items">
            {XRAY_LEGEND.map((item) => (
              <div key={item.label} className="xray-legend-item">
                <span
                  className="xray-dot"
                  style={{ backgroundColor: item.color, boxShadow: `0 0 10px ${item.color}` }}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Floating Cinematic Auto-Tour Caption Pill */}
      {tourActive && tourCaption && (
        <div className="tour-caption-banner" role="status" aria-live="polite">
          <span className="tour-pulse-dot" aria-hidden="true" />
          <span className="tour-caption-text">{tourCaption}</span>
          <button type="button" className="tour-stop-chip" onClick={onToggleTour}>
            Stop
          </button>
        </div>
      )}

      {/* Compact Interactive Showroom Action Bar (Camera Views + Hood / Doors / Air Out / Plate / Rev Engine) */}
      <div className="showroom-action-strip" aria-label="Interactive vehicle actions">
        <nav className="camera-pills" aria-label="Camera angles">
          {CAMERA_VIEWS.map((view) => (
            <button
              key={view.key}
              type="button"
              className={`camera-pill ${activePreset === view.key ? 'is-active' : ''}`}
              aria-pressed={activePreset === view.key}
              onClick={() => onSelectPreset(view.key)}
            >
              {view.label}
            </button>
          ))}
        </nav>

        <span className="action-strip-sep" aria-hidden="true" />

        <div className="mech-actions">
          <button
            type="button"
            className={`action-pill ${hoodOpen ? 'is-active' : ''}`}
            aria-pressed={hoodOpen}
            onClick={onToggleHood}
            title={`Open or close ${identity.hoodLabel.toLowerCase()} (H)`}
          >
            <CarProfile size={15} weight="regular" aria-hidden="true" />
            <span>{hoodOpen ? `Close ${identity.hoodLabel}` : identity.hoodLabel}</span>
          </button>

          <button
            type="button"
            className={`action-pill ${doorsOpen ? 'is-active' : ''}`}
            aria-pressed={doorsOpen}
            onClick={onToggleDoors}
            title="Open or close doors (D)"
          >
            <DoorOpen size={15} weight="regular" aria-hidden="true" />
            <span>{doorsOpen ? 'Close Doors' : 'Doors'}</span>
          </button>

          <button
            type="button"
            className={`action-pill is-air ${airOut ? 'is-active' : ''}`}
            aria-pressed={airOut}
            onClick={onToggleAirOut}
            title="AirRex pneumatic air-suspension bag drop (A)"
          >
            <ArrowsDownUp size={15} weight={airOut ? 'bold' : 'regular'} aria-hidden="true" />
            <span>{airOut ? 'Air Up' : 'Air Out'}</span>
          </button>

          <button
            type="button"
            className="action-pill"
            onClick={onOpenPlateEditor}
            title="Customize front & rear Japanese license plates live (L)"
          >
            <IdentificationCard size={15} weight="regular" aria-hidden="true" />
            <span>Plate</span>
          </button>

          <button
            type="button"
            className={`action-pill is-rev ${isRevving ? 'is-revving' : ''}`}
            onClick={onRevEngine}
            aria-label={`Rev the ${identity.engineLabel} engine`}
            title={`Rev the ${identity.engineLabel} engine (Space)`}
          >
            <Flame size={15} weight={isRevving ? 'fill' : 'regular'} aria-hidden="true" />
            <span>
              {isRevving
                ? `${Math.round(selectedVehicle.physics.redlineRpm / 100) * 100} RPM`
                : 'Rev Engine'}
            </span>
          </button>
        </div>

        <span className="action-strip-sep action-strip-hint-sep" aria-hidden="true" />
        <span className="action-strip-hint" aria-hidden="true">
          <Cube size={13} weight="regular" />
          Drag 360°
        </span>
      </div>

      {/* Bottom Floating Architectural Configurator Dock */}
      <footer className="config-dock" aria-label="Vehicle configurator">
        {/* 5 Paint Colors */}
        <div className="dock-section dock-paint">
          <div className="dock-header">
            <span className="dock-label">PAINT</span>
            <span className="dock-meta-value">{selectedPaint.name}</span>
          </div>

          <div className="paint-swatches" role="radiogroup" aria-label="Exterior paint color">
            {selectedVehicle.paints.map((paint) => {
              const isSelected = paint.id === selectedPaint.id;
              const isLight = paint.id === 'pearl-white';
              return (
                <button
                  key={paint.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  aria-label={`${paint.name} (${paint.finish})`}
                  className={`paint-swatch-btn ${isSelected ? 'is-selected' : ''}`}
                  onClick={() => onSelectPaint(paint)}
                >
                  <span
                    className="paint-swatch-orb"
                    style={{
                      background: `radial-gradient(circle at 30% 28%, ${paint.swatchHighlight} 0%, ${paint.hex} 48%, ${paint.swatchShadow} 100%)`,
                    }}
                  >
                    {isSelected && (
                      <Check
                        size={14}
                        weight="bold"
                        className={isLight ? 'swatch-check-dark' : 'swatch-check-light'}
                        aria-hidden="true"
                      />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="dock-divider" aria-hidden="true" />

        {/* 3 Trim Levels with Prices */}
        <div className="dock-section dock-trims">
          <div className="dock-header">
            <span className="dock-label">TRIM LEVEL</span>
            <span className="dock-meta-value dock-trim-tagline">{selectedTrim.tagline}</span>
          </div>

          <div className="trim-grid" role="radiogroup" aria-label="Trim level">
            {selectedVehicle.trims.map((trim) => {
              const isSelected = trim.id === selectedTrim.id;
              return (
                <button
                  key={trim.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  className={`trim-card ${isSelected ? 'is-selected' : ''}`}
                  onClick={() => onSelectTrim(trim)}
                >
                  <span className="trim-name">{trim.shortName}</span>
                  <span className="trim-price">{formatCurrency(trim.price)}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Big Primary DRIVE IT Button */}
        <div className="dock-cta-wrap">
          <button
            type="button"
            className="drive-cta-btn"
            onClick={onEnterDrive}
            aria-label={`Drive the configured ${selectedPaint.name} ${selectedTrim.name} ${identity.brand} ${identity.model}`}
          >
            <SteeringWheel size={22} weight="bold" className="drive-cta-icon" aria-hidden="true" />
            <span className="drive-cta-text">DRIVE IT</span>
            <ArrowRight size={19} weight="bold" className="drive-cta-arrow" aria-hidden="true" />
          </button>
        </div>
      </footer>
    </div>
  );
}
