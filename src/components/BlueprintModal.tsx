import { X } from '@phosphor-icons/react';
import { useEffect } from 'react';
import { VEHICLE_IDENTITY } from '../data/vehicleConfig';

interface BlueprintModalProps {
  open: boolean;
  onClose: () => void;
}

export function BlueprintModal({ open, onClose }: BlueprintModalProps) {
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
      className="blueprint-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="blueprint-modal-title"
      onClick={onClose}
    >
      <div className="blueprint-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="blueprint-header">
          <div>
            <p className="blueprint-eyebrow">TECHNICAL SPECIFICATION SHEET · SCALE 1:10</p>
            <h2 id="blueprint-modal-title" className="blueprint-title">
              {VEHICLE_IDENTITY.brand} {VEHICLE_IDENTITY.model} {VEHICLE_IDENTITY.edition}
            </h2>
          </div>
          <button
            type="button"
            className="icon-pill"
            onClick={onClose}
            aria-label="Close technical blueprint"
          >
            <X size={18} weight="regular" aria-hidden="true" />
          </button>
        </div>

        <div className="blueprint-body">
          <img
            src="/blueprint.jpg"
            alt="Nissan GT-R R35 LB-WORKS technical blueprint sheet showing front, rear, side, top views and aerodynamic parts"
            className="blueprint-image"
          />
        </div>

        <div className="blueprint-footer">
          <span>L {VEHICLE_IDENTITY.dimensions.lengthMm} mm</span>
          <span>W {VEHICLE_IDENTITY.dimensions.widthMm} mm</span>
          <span>H {VEHICLE_IDENTITY.dimensions.heightMm} mm</span>
          <span>Weight {VEHICLE_IDENTITY.dimensions.weightKg} kg</span>
          <span>ADVAN NEOVA AD09 · 20&quot; Forged</span>
        </div>
      </div>
    </div>
  );
}
