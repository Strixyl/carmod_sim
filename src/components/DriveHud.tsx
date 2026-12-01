import {
  ArrowCounterClockwise,
  ArrowLeft,
  Camera,
  CloudRain,
  FlagCheckered,
  Flame,
  Gauge,
  Lightbulb,
  Lightning,
  Snowflake,
  SpeakerHigh,
  SpeakerSlash,
  Timer,
} from '@phosphor-icons/react';
import {
  DriveHandlingMode,
  DriveMapId,
  DriveTelemetry,
  GraphicsQuality,
  MinimapData,
  SpeedUnit,
  SurfaceType,
  TransmissionMode,
} from '../engine/ShowroomEngine';
import { PaintOption, TrimOption, VehicleDefinition } from '../vehicles/types';

interface DriveHudProps {
  visible: boolean;
  telemetry: DriveTelemetry;
  minimapData: MinimapData | null;
  selectedVehicle: VehicleDefinition;
  selectedPaint: PaintOption;
  selectedTrim: TrimOption;
  speedUnit: SpeedUnit;
  graphicsQuality: GraphicsQuality;
  muted: boolean;
  onExitDrive: () => void;
  onCycleCamera: () => void;
  onSelectHandlingMode: (mode: DriveHandlingMode) => void;
  onSelectTransmissionMode: (mode: TransmissionMode) => void;
  onShiftGear: (dir: 'up' | 'down') => void;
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

function formatLapMs(ms: number): string {
  const totalSec = Math.max(0, ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const hundredths = Math.floor((totalSec - Math.floor(totalSec)) * 100);
  return `${mins}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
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
  minimapData,
  selectedVehicle,
  selectedPaint,
  selectedTrim,
  speedUnit,
  graphicsQuality,
  muted,
  onExitDrive,
  onCycleCamera,
  onSelectHandlingMode,
  onSelectTransmissionMode,
  onShiftGear,
  onSelectDriveMap,
  onToggleSpeedUnit,
  onToggleGraphicsQuality,
  onToggleHeadlights,
  onToggleMute,
  onResetCar,
  onVirtualControl,
}: DriveHudProps) {
  const idleRpm = selectedVehicle.physics.idleRpm;
  const redlineRpm = selectedVehicle.physics.redlineRpm;
  const rpmRatio = Math.max(0, Math.min(1, (telemetry.rpm - idleRpm) / Math.max(1000, redlineRpm - idleRpm)));
  const activeSegments = Math.round(rpmRatio * RPM_SEGMENTS);
  const hasTurbo = selectedVehicle.audio.hasTurbo;
  const maxBoost = Math.max(1, selectedVehicle.audio.maxBoostPsi);
  const boostRatio = hasTurbo
    ? Math.max(0, Math.min(1, telemetry.boostPsi / maxBoost))
    : rpmRatio;
  const gearLabel = telemetry.gear === 0 ? 'R' : String(telemetry.gear);
  const rearPct = 100 - telemetry.awdFrontPct;
  const drivetrainTag =
    selectedVehicle.physics.drivetrain === 'awd'
      ? `AWD ${telemetry.awdFrontPct}:${rearPct}`
      : selectedVehicle.physics.drivetrain.toUpperCase();

  const isMph = speedUnit === 'mph';
  const displaySpeed = isMph ? Math.round(telemetry.speedKmh * 0.621371) : telemetry.speedKmh;
  const displayTopSpeed = isMph
    ? Math.round(telemetry.topSpeedKmh * 0.621371)
    : telemetry.topSpeedKmh;

  const speedRushOpacity = Math.min(
    1,
    Math.max(0, (telemetry.speedKmh - 190) / 145) + (telemetry.isBoosting ? 0.28 : 0)
  );
  const showDriftBoard =
    telemetry.activeDriftScore > 0 ||
    telemetry.totalDriftScore > 0 ||
    telemetry.driftLostFlash ||
    telemetry.handlingMode === 'drift';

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
      {/* Subtle High-Speed Peripheral Speed-Rush Vignette (> 190 km/h & Overboost) */}
      <div
        className={`speed-rush-overlay ${telemetry.isBoosting ? 'is-boosting' : ''}`}
        style={{ opacity: Number(speedRushOpacity.toFixed(3)) }}
        aria-hidden="true"
      />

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
            <span className="drive-badge-model">{selectedVehicle.identity.model}</span>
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

          {/* DCT Transmission Mode Switcher: Auto | Manual Paddles (Q/E) */}
          <div
            className="handling-mode-switcher"
            role="radiogroup"
            aria-label="Transmission shifting mode"
          >
            <button
              type="button"
              role="radio"
              aria-checked={telemetry.transmissionMode === 'auto'}
              className={`handling-pill ${telemetry.transmissionMode === 'auto' ? 'is-active' : ''}`}
              onClick={() => onSelectTransmissionMode('auto')}
              title="Automatic DCT shifting (T)"
            >
              <span>Auto</span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={telemetry.transmissionMode === 'manual'}
              className={`handling-pill ${telemetry.transmissionMode === 'manual' ? 'is-active is-manual-mode' : ''}`}
              onClick={() => onSelectTransmissionMode('manual')}
              title="Manual paddle shifting with Q (down) / E (up) (T)"
            >
              <span>Manual</span>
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

      {/* Top-Right Telemetry Rail: Live Track Minimap + Lap Timer + Drift Combo */}
      <aside className="drive-radar-rail" aria-label="Track map, lap timer, and drift telemetry">
        {minimapData && (
          <div className="minimap-card">
            <div className="minimap-head">
              <span>{telemetry.driveMap === 'wangan' ? 'WANGAN LOOP' : 'HAKONE PASS'}</span>
              <span className="minimap-dist">{telemetry.distanceKm.toFixed(1)} KM</span>
            </div>
            <svg className="minimap-svg" viewBox="0 0 100 100" aria-hidden="true">
              <path d={minimapData.pathD} className="minimap-track-glow" />
              <path d={minimapData.pathD} className="minimap-track-line" />
              {minimapData.sectors.map((sec, idx) => (
                <circle key={idx} cx={sec.x} cy={sec.y} r={1.8} className="minimap-sector-dot" />
              ))}
              <circle
                cx={minimapData.startX}
                cy={minimapData.startY}
                r={2.8}
                className="minimap-start-dot"
              />
              <g
                transform={`translate(${telemetry.minimapX.toFixed(1)}, ${telemetry.minimapY.toFixed(1)}) rotate(${telemetry.minimapHeadingDeg.toFixed(1)})`}
              >
                <polygon points="0,-5.4 3.6,4.2 0,2.2 -3.6,4.2" className="minimap-car-arrow" />
              </g>
            </svg>
          </div>
        )}

        {telemetry.driveMap === 'wangan' && (
          <div className="lap-timer-card">
            <div className="lap-row">
              <span className="lap-label">
                <FlagCheckered size={12} weight="bold" aria-hidden="true" />
                LAP {telemetry.lapNumber}
              </span>
              <span className="lap-time">{formatLapMs(telemetry.currentLapMs)}</span>
            </div>
            <div className="lap-row is-best">
              <span className="lap-label">BEST</span>
              <span className="lap-best-val">
                {telemetry.bestLapMs !== null ? formatLapMs(telemetry.bestLapMs) : '--:--.--'}
              </span>
            </div>
          </div>
        )}

        {showDriftBoard && (
          <div
            className={`drift-score-card ${telemetry.activeDriftScore > 0 ? 'is-active' : ''} ${
              telemetry.driftLostFlash ? 'is-lost' : ''
            }`}
          >
            <div className="drift-head">
              <span className="drift-label">DRIFT PTS</span>
              <span className="drift-total">{telemetry.totalDriftScore.toLocaleString()}</span>
            </div>
            {telemetry.driftLostFlash ? (
              <div className="drift-lost-msg">WALL HIT · COMBO LOST</div>
            ) : telemetry.activeDriftScore > 0 ? (
              <div className="drift-live-row">
                <span className="drift-live-pts">
                  +{telemetry.activeDriftScore.toLocaleString()}
                </span>
                <span className="drift-mult-badge">×{telemetry.driftMultiplier}</span>
              </div>
            ) : null}
          </div>
        )}
      </aside>

      {/* Dynamic Status Pill Stack (Launch Control / 0-100 Sprint / Sector Split / Boost / Drift) */}
      <div className="drive-status-stack" aria-live="polite">
        {telemetry.launchControlArmed && (
          <div className="drive-status-pill is-launch">
            <Flame size={15} weight="fill" aria-hidden="true" />
            <span>
              LAUNCH CONTROL · {selectedVehicle.physics.launchRpm.toLocaleString()} RPM — RELEASE
              BRAKE
            </span>
          </div>
        )}
        {telemetry.zeroToHundredSec !== null && (
          <div className="drive-status-pill is-sprint">
            <Timer size={15} weight="bold" aria-hidden="true" />
            <span>
              0–100 KM/H · {telemetry.zeroToHundredSec.toFixed(2)}s
              {telemetry.bestZeroToHundredSec !== null
                ? ` (BEST ${telemetry.bestZeroToHundredSec.toFixed(2)}s)`
                : ''}
            </span>
          </div>
        )}
        {telemetry.lastSectorLabel && (
          <div className="drive-status-pill is-sector">
            <FlagCheckered size={14} weight="bold" aria-hidden="true" />
            <span>{telemetry.lastSectorLabel}</span>
          </div>
        )}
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
              <kbd>W</kbd>
              <kbd>S</kbd>
              <span>Launch</span>
            </div>
            <div className="key-group">
              <kbd>Q</kbd>
              <kbd>E</kbd>
              <span>Shift</span>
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
            {telemetry.transmissionMode === 'manual' && (
              <>
                <button
                  type="button"
                  className="touch-pad-btn"
                  onClick={() => onShiftGear('down')}
                >
                  −G
                </button>
                <button
                  type="button"
                  className="touch-pad-btn"
                  onClick={() => onShiftGear('up')}
                >
                  +G
                </button>
              </>
            )}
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
                <span className="cluster-caption">{hasTurbo ? 'BOOST' : 'RPM'}</span>
                <span className="boost-val">
                  {hasTurbo ? `${telemetry.boostPsi.toFixed(1)} PSI` : `${telemetry.rpm}`}
                </span>
              </div>
              <div className="boost-track">
                <div
                  className={`boost-fill ${telemetry.isBoosting ? 'is-overboost' : ''}`}
                  style={{ width: `${Math.round(boostRatio * 100)}%` }}
                />
              </div>
              <div className="session-mini-stats">
                <span>{drivetrainTag}</span>
                <span>MAX {displayTopSpeed}</span>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
