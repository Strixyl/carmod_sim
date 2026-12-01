import { Check, LockSimple, Sparkle, X } from '@phosphor-icons/react';
import { useEffect } from 'react';
import { VEHICLE_REGISTRY } from '../vehicles/registry';
import { formatCurrency, VehicleDefinition } from '../vehicles/types';

interface GarageSelectorProps {
  open: boolean;
  activeVehicleId: string;
  loadingVehicleId: string | null;
  onSelectVehicle: (def: VehicleDefinition) => void;
  onClose: () => void;
}

export function GarageSelector({
  open,
  activeVehicleId,
  loadingVehicleId,
  onSelectVehicle,
  onClose,
}: GarageSelectorProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const readyCount = VEHICLE_REGISTRY.filter((e) => e.definition.status === 'ready').length;

  return (
    <div
      className="garage-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="garage-modal-title"
      onClick={onClose}
    >
      <div className="garage-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="garage-header">
          <div>
            <p className="garage-eyebrow">
              MODULAR PROCEDURAL GARAGE · {readyCount} READY / {VEHICLE_REGISTRY.length} ROSTER
            </p>
            <h2 id="garage-modal-title" className="garage-title">
              Select Vehicle
            </h2>
          </div>

          <button
            type="button"
            className="icon-pill"
            onClick={onClose}
            aria-label="Close garage selector"
          >
            <X size={18} weight="regular" aria-hidden="true" />
          </button>
        </div>

        <div className="garage-grid">
          {VEHICLE_REGISTRY.map(({ definition: def }) => {
            const isSelected = def.id === activeVehicleId;
            const isReady = def.status === 'ready';
            const isLoading = loadingVehicleId === def.id;
            const topSpec = def.trims[def.trims.length - 1];
            const peakHp = topSpec?.specs[0]?.value ?? 0;

            return (
              <button
                key={def.id}
                type="button"
                className={`garage-card ${isSelected ? 'is-selected' : ''} ${
                  !isReady ? 'is-planned' : ''
                }`}
                disabled={!isReady || isLoading}
                onClick={() => onSelectVehicle(def)}
              >
                <span
                  className="garage-card-accent"
                  style={{ backgroundColor: def.previewAccentHex }}
                  aria-hidden="true"
                />

                <div className="garage-card-top">
                  <span className="garage-card-brand">{def.identity.brand}</span>
                  {isSelected ? (
                    <span className="garage-status-pill is-active">
                      <Check size={11} weight="bold" aria-hidden="true" />
                      ACTIVE
                    </span>
                  ) : isReady ? (
                    <span className="garage-status-pill is-ready">
                      <Sparkle size={11} weight="fill" aria-hidden="true" />
                      {isLoading ? 'LOADING...' : 'DRIVE READY'}
                    </span>
                  ) : (
                    <span className="garage-status-pill is-soon">
                      <LockSimple size={11} weight="bold" aria-hidden="true" />
                      COMING SOON
                    </span>
                  )}
                </div>

                <div className="garage-card-name">
                  <span>{def.identity.model}</span>
                  <span className="garage-card-edition">{def.identity.edition}</span>
                </div>

                <p className="garage-card-desc">{def.identity.subtitle}</p>

                <div className="garage-card-specs">
                  <span>{peakHp} HP</span>
                  <span>{def.identity.engineLabel}</span>
                  <span>{def.identity.drivetrainLabel}</span>
                </div>

                <div className="garage-card-footer">
                  <span className="garage-card-layout">
                    {def.identity.engineLayout.toUpperCase()}-ENGINE ·{' '}
                    {def.identity.doorStyle.toUpperCase()} DOORS
                  </span>
                  <span className="garage-card-price">
                    {formatCurrency(def.trims[0]?.price ?? 0)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
