import {
  ArrowCounterClockwise,
  ArrowLeft,
  Camera,
  CloudRain,
  Flame,
  Gauge,
  Lightbulb,
  Lightning,
  Snowflake,
  SpeakerHigh,
  SpeakerSlash,
} from '@phosphor-icons/react';
import { PaintOption, TrimOption } from '../data/vehicleConfig';
import {
  DriveHandlingMode,
  DriveMapId,
  DriveTelemetry,
  GraphicsQuality,
  SpeedUnit,
  SurfaceType,
} from '../engine/ShowroomEngine';

interface DriveHudProps {
  visible: boolean;
  telemetry: DriveTelemetry;
  selectedPaint: PaintOption;
  selectedTrim: TrimOption;
  speedUnit: SpeedUnit;
  graphicsQuality: GraphicsQuality;
  muted: boolean;
  onExitDrive: () => void;
  onCycleCamera: () => void;
  onSelectHandlingMode: (mode: DriveHandlingMode) => void;
  onSelectDriveMap: (map: DriveMapId) => void;
  onToggleSpeedUnit: () => void;
  onToggleGraphicsQuality: () => void;
  onToggleHeadlights: () => void;
  onToggleMute: () => void;
  onResetCar: () => void;
  onVirtualControl: (
    control: 'forward' | 'backward' | 'left' | 'right' | 'drift' | 'boost',
    active: boolean
  ) => void;
}

const CAMERA_LABELS: Record<DriveTelemetry['cameraMode'], string> = {
  chase: 'Chase Cam',
  cockpit: 'Cockpit',
  hood: 'Hood Cam',
  cinematic: 'Cinematic',
};

const SURFACE_LABELS: Record<SurfaceType, string> = {
  asphalt: 'DRY DECK',
  wet: 'WET PUDDLE',
  kerb: 'KERB RUMBLE',
  snow: 'ALPINE SNOW',
};

const RPM_SEGMENTS = 24;

export function DriveHud({
  visible,
  telemetry,
  selectedPaint,
  selectedTrim,
  speedUnit,
  graphicsQuality,
  muted,
  onExitDrive,
  onCycleCamera,
  onSelectHandlingMode,
  onSelectDriveMap,
  onToggleSpeedUnit,
  onToggleGraphicsQuality,
  onToggleHeadlights,
  onToggleMute,
  onResetCar,
  onVirtualControl,
}: DriveHudProps) {
  const rpmRatio = Math.max(0, Math.min(1, (telemetry.rpm - 900) / 6900));
  const activeSegments = Math.round(rpmRatio * RPM_SEGMENTS);
  const boostRatio = Math.max(0, Math.min(1, telemetry.boostPsi / 24.5));
  const gearLabel = telemetry.gear === 0 ? 'R' : String(telemetry.gear);
  const rearPct = 100 - telemetry.awdFrontPct;

  const isMph = speedUnit === 'mph';
  const displaySpeed = isMph ? Math.round(telemetry.speedKmh * 0.621371) : telemetry.speedKmh;
  const displayTopSpeed = isMph
    ? Math.round(telemetry.topSpeedKmh * 0.621371)
    : telemetry.topSpeedKmh;

  const bindHold = (control: 'forward' | 'backward' | 'left' | 'right' | 'drift' | 'boost') => ({
    onPointerDown: () => onVirtualControl(control, true),
    onPointerUp: () => onVirtualControl(control, false),
    onPointerLeave: () => onVirtualControl(control, false),
    onPointerCancel: () => onVirtualControl(control, false),
  });

  return (
    <div
      className={`drive-hud ${visible ? 'is-visible' : 'is-hidden'}`}
      aria-hidden={!visible}
    >
      {/* Top Drive Bar */}
      <header className="drive-top-bar">
        <div className="drive-left-group">
          <button
            type="button"
            className="drive-back-btn"
            onClick={onExitDrive}
            aria-label="Return to Showroom"
          >
            <ArrowLeft size={17} weight="bold" aria-hidden="true" />
            <span>Showroom</span>
          </button>

          <div className="drive-vehicle-badge">
            <span
              className="drive-paint-dot"
              style={{ backgroundColor: selectedPaint.hex }}
              aria-hidden="true"
            />
            <span className="drive-badge-model">GT-R R35</span>
            <span className="drive-badge-sep" aria-hidden="true">·</span>
            <span className="drive-badge-trim">{selectedTrim.name}</span>
          </div>
        </div>

        <div className="drive-top-controls">
          {/* Driving Environment Switcher: Wangan Wet Expressway | Hakone Snowy Alpine Pass */}
          <div
            className="drive-map-switcher"
            role="radiogroup"
            aria-label="Driving environment"
          >
            <button
              type="button"
              role="radio"
              aria-checked={telemetry.driveMap === 'wangan'}
              className={`handling-pill ${telemetry.driveMap === 'wangan' ? 'is-active' : ''}`}
              onClick={() => onSelectDriveMap('wangan')}
            >
              <CloudRain size={14} weight="regular" aria-hidden="true" />
              <span>Wangan Wet</span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={telemetry.driveMap === 'hakone'}
              className={`handling-pill ${telemetry.driveMap === 'hakone' ? 'is-active is-snow-map' : ''}`}
              onClick={() => onSelectDriveMap('hakone')}
            >
              <Snowflake size={14} weight="regular" aria-hidden="true" />
              <span>Hakone Snow</span>
            </button>
          </div>

          {/* Track AWD / Drift Spec Handling Mode Switcher */}
          <div
            className="handling-mode-switcher"
            role="radiogroup"
            aria-label="Drivetrain handling mode"
          >
            <button
              type="button"
              role="radio"
              aria-checked={telemetry.handlingMode === 'track'}
              className={`handling-pill ${telemetry.handlingMode === 'track' ? 'is-active' : ''}`}
              onClick={() => onSelectHandlingMode('track')}
            >
              <Gauge size={14} weight="regular" aria-hidden="true" />
              <span>Track AWD</span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={telemetry.handlingMode === 'drift'}
              className={`handling-pill ${telemetry.handlingMode === 'drift' ? 'is-active is-drift-mode' : ''}`}
              onClick={() => onSelectHandlingMode('drift')}
            >
              <span>Drift Spec</span>
            </button>
          </div>

          <button
            type="button"
            className="utility-btn"
            onClick={onCycleCamera}
            aria-label="Switch camera view"
          >
            <Camera size={16} weight="regular" aria-hidden="true" />
            <span className="utility-btn-label">{CAMERA_LABELS[telemetry.cameraMode]}</span>
          </button>

          <button
            type="button"
            className={`utility-btn ${telemetry.headlightsOn ? 'is-lit' : ''}`}
            onClick={onToggleHeadlights}
            aria-label="Toggle headlights"
            aria-pressed={telemetry.headlightsOn}
          >
            <Lightbulb
              size={16}
              weight={telemetry.headlightsOn ? 'fill' : 'regular'}
              aria-hidden="true"
            />
            <span className="utility-btn-label">Lights</span>
          </button>

          <button
            type="button"
            className={`utility-btn ${graphicsQuality === 'performance' ? 'is-lit' : ''}`}
            onClick={onToggleGraphicsQuality}
            aria-label={`Switch graphics preset from ${graphicsQuality === 'high' ? 'High' : 'Performance'}`}
            title={
              graphicsQuality === 'high'
                ? 'Graphics: High — click for Performance mode'
                : 'Graphics: Performance — click for High mode'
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
            onClick={onResetCar}
            aria-label="Reset vehicle on track"
            title="Reset to start straight (R)"
          >
            <ArrowCounterClockwise size={16} weight="regular" aria-hidden="true" />
          </button>

          <button
            type="button"
            className="utility-btn"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute engine audio' : 'Mute engine audio'}
            aria-pressed={!muted}
          >
            {muted ? (
              <SpeakerSlash size={16} weight="regular" aria-hidden="true" />
            ) : (
              <SpeakerHigh size={16} weight="regular" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      {/* Dynamic Status Pill (Boost / Drift) */}
      <div className="drive-status-stack" aria-live="polite">
        {telemetry.isBoosting && (
          <div className="drive-status-pill is-boost">
            <Flame size={15} weight="fill" aria-hidden="true" />
            <span>TWIN-TURBO OVERBOOST</span>
          </div>
        )}
        {telemetry.isDrifting && (
          <div className="drive-status-pill is-drift">
            <span>
              {telemetry.driveMap === 'hakone'
                ? 'SNOW DRIFT SLIDE'
                : telemetry.handlingMode === 'drift'
                  ? 'DRIFT SPEC SLIDE'
                  : 'ATTESA AWD SLIDE'}
            </span>
          </div>
        )}
      </div>

      {/* Bottom Telemetry & Controls */}
      <div className="drive-bottom-bar">
        {/* Keyboard Legend & Quick Touch/Mouse Controls */}
        <div className="drive-controls-panel">
          <div className="key-legend">
            <div className="key-group">
              <kbd>W</kbd>
              <kbd>A</kbd>
              <kbd>S</kbd>
              <kbd>D</kbd>
              <span>Drive</span>
            </div>
            <div className="key-group">
              <kbd>Space</kbd>
              <span>Drift</span>
            </div>
            <div className="key-group">
              <kbd>Shift</kbd>
              <span>Boost</span>
            </div>
            <div className="key-group">
              <kbd>C</kbd>
              <span>Cam</span>
            </div>
            <div className="key-group">
              <kbd>M</kbd>
              <span>AWD/Drift</span>
            </div>
            <div className="key-group">
              <kbd>Esc</kbd>
              <span>Exit</span>
            </div>
          </div>

          <div className="touch-pad-row">
            <button type="button" className="touch-pad-btn" {...bindHold('left')}>
              ←
            </button>
            <button type="button" className="touch-pad-btn" {...bindHold('right')}>
              →
            </button>
            <button type="button" className="touch-pad-btn" {...bindHold('backward')}>
              Brake
            </button>
            <button type="button" className="touch-pad-btn is-accent" {...bindHold('forward')}>
              Gas
            </button>
            <button type="button" className="touch-pad-btn" {...bindHold('boost')}>
              Boost
            </button>
          </div>
        </div>

        {/* R35 Digital Instrument Cluster */}
        <section className="telemetry-cluster" aria-label="Vehicle telemetry">
          <div className="rpm-bar" aria-hidden="true">
            {Array.from({ length: RPM_SEGMENTS }).map((_, i) => {
              const isLit = i < activeSegments;
              const zone =
                i >= RPM_SEGMENTS - 5
                  ? 'is-redline'
                  : i >= RPM_SEGMENTS - 10
                    ? 'is-amber'
                    : 'is-normal';
              return (
                <span
                  key={i}
                  className={`rpm-seg ${zone} ${isLit ? 'is-lit' : ''} ${
                    telemetry.isRevLimiting && zone === 'is-redline' ? 'is-flash' : ''
                  }`}
                />
              );
            })}
          </div>

          <div className="cluster-main">
            <div className="gear-box" aria-label={`Gear ${gearLabel}`}>
              <span className="cluster-caption">GEAR</span>
              <span className="gear-digit">{gearLabel}</span>
            </div>

            <div className="speed-readout">
              <span className="speed-digit">{displaySpeed}</span>
              <div className="speed-meta-col">
                <button
                  type="button"
                  className="speed-unit-toggle"
                  onClick={onToggleSpeedUnit}
                  title="Toggle KM/H or MPH"
                  aria-label={`Switch speed unit from ${isMph ? 'MPH' : 'KM/H'}`}
                >
                  {isMph ? 'MPH' : 'KM/H'}
                </button>
                <span className={`surface-tag is-${telemetry.surfaceType}`}>
                  {SURFACE_LABELS[telemetry.surfaceType]}
                </span>
              </div>
            </div>

            <div className="boost-readout">
              <div className="boost-header">
                <span className="cluster-caption">BOOST</span>
                <span className="boost-val">{telemetry.boostPsi.toFixed(1)} PSI</span>
              </div>
              <div className="boost-track">
                <div
                  className={`boost-fill ${telemetry.isBoosting ? 'is-overboost' : ''}`}
                  style={{ width: `${Math.round(boostRatio * 100)}%` }}
                />
              </div>
              <div className="session-mini-stats">
                <span>
                  AWD {telemetry.awdFrontPct}:{rearPct}
                </span>
                <span>MAX {displayTopSpeed}</span>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
