import { X } from '@phosphor-icons/react';
import { useEffect } from 'react';
import { LicensePlateStyle } from '../engine/ShowroomEngine';

export interface PlateState {
  region: string;
  code: string;
  style: LicensePlateStyle;
}

interface PlateEditorModalProps {
  open: boolean;
  plate: PlateState;
  onChange: (next: PlateState) => void;
  onClose: () => void;
}

const PLATE_PRESETS: Array<{ label: string; plate: PlateState }> = [
  { label: 'Shinagawa JDM', plate: { region: '品川 300', code: '35-00', style: 'jdm-white' } },
  { label: 'Yokohama R-35', plate: { region: '横浜 330', code: 'R-35', style: 'jdm-white' } },
  { label: 'Tokyo Wangan', plate: { region: '東京 302', code: '77-77', style: 'jdm-white' } },
  { label: 'LB★WORKS Show', plate: { region: 'LB★PERFORMANCE', code: 'GT-R R35', style: 'show-dark' } },
];

export function PlateEditorModal({ open, plate, onChange, onClose }: PlateEditorModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="plate-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="plate-editor-title"
      onClick={onClose}
    >
      <div className="plate-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="plate-header">
          <div>
            <p className="plate-eyebrow">LIVE CANVAS TEXTURE · FRONT & REAR</p>
            <h2 id="plate-editor-title" className="plate-title">
              License Plate Studio
            </h2>
          </div>
          <button
            type="button"
            className="icon-pill"
            onClick={onClose}
            aria-label="Close license plate editor"
          >
            <X size={17} weight="regular" aria-hidden="true" />
          </button>
        </div>

        {/* Live Plate Preview */}
        <div className={`plate-preview ${plate.style === 'show-dark' ? 'is-dark' : 'is-jdm'}`}>
          <span className="plate-preview-region">{plate.region || '品川 300'}</span>
          <span className="plate-preview-code">{plate.code || '35-00'}</span>
        </div>

        {/* Style Switcher */}
        <div className="plate-style-row" role="radiogroup" aria-label="License plate style">
          <button
            type="button"
            role="radio"
            aria-checked={plate.style === 'jdm-white'}
            className={`plate-style-btn ${plate.style === 'jdm-white' ? 'is-active' : ''}`}
            onClick={() => onChange({ ...plate, style: 'jdm-white' })}
          >
            JDM White Plate
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={plate.style === 'show-dark'}
            className={`plate-style-btn ${plate.style === 'show-dark' ? 'is-active' : ''}`}
            onClick={() => onChange({ ...plate, style: 'show-dark' })}
          >
            LB★WORKS Dark Show
          </button>
        </div>

        {/* Live Inputs */}
        <div className="plate-inputs-grid">
          <label className="plate-field">
            <span>REGION / HEADER</span>
            <input
              type="text"
              maxLength={14}
              value={plate.region}
              onChange={(e) => onChange({ ...plate, region: e.target.value })}
              placeholder="品川 300"
            />
          </label>
          <label className="plate-field">
            <span>PLATE NUMBER</span>
            <input
              type="text"
              maxLength={12}
              value={plate.code}
              onChange={(e) => onChange({ ...plate, code: e.target.value })}
              placeholder="35-00"
            />
          </label>
        </div>

        {/* Quick JDM Presets */}
        <div className="plate-presets">
          {PLATE_PRESETS.map((item) => (
            <button
              key={item.label}
              type="button"
              className="plate-preset-chip"
              onClick={() => onChange(item.plate)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
