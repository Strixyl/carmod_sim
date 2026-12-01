import {
  ArrowCounterClockwise,
  Camera,
  Check,
  LinkSimple,
  Sparkle,
  SunHorizon,
  X,
} from '@phosphor-icons/react';
import { PhotoModeSettings } from '../engine/ShowroomEngine';

interface PhotoModeBarProps {
  visible: boolean;
  isLightStudio: boolean;
  settings: PhotoModeSettings;
  watermark: boolean;
  linkCopied: boolean;
  onUpdateSettings: (partial: Partial<PhotoModeSettings>) => void;
  onResetSettings: () => void;
  onToggleWatermark: () => void;
  onCapture: () => void;
  onCopyBuildLink: () => void;
  onClose: () => void;
}

const LENS_PRESETS = [24, 35, 50, 85] as const;

export function PhotoModeBar({
  visible,
  isLightStudio,
  settings,
  watermark,
  linkCopied,
  onUpdateSettings,
  onResetSettings,
  onToggleWatermark,
  onCapture,
  onCopyBuildLink,
  onClose,
}: PhotoModeBarProps) {
  if (!visible) return null;

  return (
    <div
      className={`photo-mode-layer ${isLightStudio ? 'is-light-studio' : ''}`}
      role="region"
      aria-label="Studio Photo Mode controls"
    >
      {/* Subtle Camera Viewfinder Corner Brackets */}
      <div className="photo-viewfinder-frame" aria-hidden="true">
        <span className="vf-corner vf-tl" />
        <span className="vf-corner vf-tr" />
        <span className="vf-corner vf-bl" />
        <span className="vf-corner vf-br" />
      </div>

      {/* Top Minimal Photo Mode Bar */}
      <div className="photo-top-bar">
        <div className="photo-badge">
          <span className="photo-rec-dot" aria-hidden="true" />
          <span>STUDIO PHOTO MODE</span>
          <span className="photo-badge-sub">DRAG TO FRAME · SCROLL TO ZOOM</span>
        </div>

        <div className="photo-top-actions">
          <button
            type="button"
            className={`photo-pill-btn ${linkCopied ? 'is-success' : ''}`}
            onClick={onCopyBuildLink}
            aria-label="Copy shareable build link"
          >
            {linkCopied ? (
              <Check size={15} weight="bold" aria-hidden="true" />
            ) : (
              <LinkSimple size={15} weight="regular" aria-hidden="true" />
            )}
            <span>{linkCopied ? 'Link Copied' : 'Share Build'}</span>
          </button>

          <button
            type="button"
            className="photo-pill-btn"
            onClick={onResetSettings}
            title="Reset lens & lighting"
            aria-label="Reset photo studio settings"
          >
            <ArrowCounterClockwise size={15} weight="regular" aria-hidden="true" />
            <span>Reset</span>
          </button>

          <button
            type="button"
            className="photo-pill-btn is-exit"
            onClick={onClose}
            aria-label="Exit Photo Mode (Esc)"
          >
            <X size={15} weight="bold" aria-hidden="true" />
            <span>Exit</span>
          </button>
        </div>
      </div>

      {/* Bottom Floating Studio Camera & Light Rig Deck */}
      <div className="photo-dock">
        {/* 35mm Focal Length Presets */}
        <div className="photo-control-group">
          <span className="photo-control-label">LENS</span>
          <div className="photo-lens-pills" role="radiogroup" aria-label="Lens focal length">
            {LENS_PRESETS.map((mm) => {
              const active = Math.abs(settings.focalLengthMm - mm) < 2;
              return (
                <button
                  key={mm}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className={`photo-lens-pill ${active ? 'is-active' : ''}`}
                  onClick={() => onUpdateSettings({ focalLengthMm: mm })}
                >
                  {mm}mm
                </button>
              );
            })}
          </div>
        </div>

        <span className="photo-dock-sep" aria-hidden="true" />

        {/* Studio Light Rig Azimuth Rotation */}
        <label className="photo-slider-group">
          <div className="photo-slider-head">
            <span className="photo-control-label">
              <SunHorizon size={12} weight="regular" aria-hidden="true" />
              LIGHT RIG
            </span>
            <span className="photo-slider-val">{Math.round(settings.lightAngleDeg)}°</span>
          </div>
          <input
            type="range"
            min={0}
            max={360}
            step={1}
            value={settings.lightAngleDeg}
            onChange={(e) => onUpdateSettings({ lightAngleDeg: Number(e.target.value) })}
            className="photo-range"
          />
        </label>

        {/* Exposure Compensation */}
        <label className="photo-slider-group">
          <div className="photo-slider-head">
            <span className="photo-control-label">EXPOSURE</span>
            <span className="photo-slider-val">
              {settings.exposureOffset >= 0 ? '+' : ''}
              {settings.exposureOffset.toFixed(2)}
            </span>
          </div>
          <input
            type="range"
            min={-0.35}
            max={0.4}
            step={0.05}
            value={settings.exposureOffset}
            onChange={(e) => onUpdateSettings({ exposureOffset: Number(e.target.value) })}
            className="photo-range"
          />
        </label>

        {/* Selective Bloom */}
        <label className="photo-slider-group">
          <div className="photo-slider-head">
            <span className="photo-control-label">
              <Sparkle size={12} weight="regular" aria-hidden="true" />
              BLOOM
            </span>
            <span className="photo-slider-val">{Math.round(settings.bloomStrength * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={0.95}
            step={0.05}
            value={settings.bloomStrength}
            onChange={(e) => onUpdateSettings({ bloomStrength: Number(e.target.value) })}
            className="photo-range"
          />
        </label>

        <span className="photo-dock-sep" aria-hidden="true" />

        {/* Watermark Toggle + Primary Capture PNG Shutter */}
        <div className="photo-capture-actions">
          <button
            type="button"
            className={`photo-badge-toggle ${watermark ? 'is-active' : ''}`}
            aria-pressed={watermark}
            onClick={onToggleWatermark}
            title="Include LB★WORKS spec badge on exported PNG"
          >
            {watermark ? 'Badge On' : 'Clean'}
          </button>

          <button
            type="button"
            className="photo-shutter-btn"
            onClick={onCapture}
            aria-label="Capture PNG studio photograph"
          >
            <Camera size={17} weight="fill" aria-hidden="true" />
            <span>Capture PNG</span>
          </button>
        </div>
      </div>
    </div>
  );
}
