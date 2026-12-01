import { X } from '@phosphor-icons/react';
import { useEffect } from 'react';
import { VehicleDefinition } from '../vehicles/types';

interface BlueprintModalProps {
  open: boolean;
  vehicle: VehicleDefinition;
  onClose: () => void;
}

export function BlueprintModal({ open, vehicle, onClose }: BlueprintModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !vehicle.identity.blueprintUrl) return null;
  const id = vehicle.identity;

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
              {id.brand} {id.model} {id.edition}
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
            src={id.blueprintUrl}
            alt={`${id.brand} ${id.model} ${id.edition} technical blueprint sheet`}
            className="blueprint-image"
          />
        </div>

        <div className="blueprint-footer">
          <span>L {id.dimensions.lengthMm} mm</span>
          <span>W {id.dimensions.widthMm} mm</span>
          <span>H {id.dimensions.heightMm} mm</span>
          <span>Weight {id.dimensions.weightKg} kg</span>
          <span>{id.engineLabel} · {id.drivetrainLabel}</span>
        </div>
      </div>
    </div>
  );
}
