import { Code, Cpu, X } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import { EngineTechStats } from '../engine/ShowroomEngine';
import { VehicleDefinition } from '../vehicles/types';

interface TechTelemetryDrawerProps {
  open: boolean;
  isLightStudio: boolean;
  vehicle: VehicleDefinition;
  getStats: () => EngineTechStats | null;
  onClose: () => void;
}

export function TechTelemetryDrawer({
  open,
  isLightStudio,
  vehicle,
  getStats,
  onClose,
}: TechTelemetryDrawerProps) {
  const [stats, setStats] = useState<EngineTechStats | null>(null);

  useEffect(() => {
    if (!open) return;
    setStats(getStats());
    const id = window.setInterval(() => {
      setStats(getStats());
    }, 450);
    return () => window.clearInterval(id);
  }, [open, getStats]);

  if (!open) return null;

  return (
    <aside
      className={`tech-drawer ${isLightStudio ? 'is-light-studio' : ''}`}
      aria-label="Live procedural WebGL engine telemetry"
    >
      <div className="tech-drawer-head">
        <div className="tech-drawer-title-wrap">
          <Code size={14} weight="bold" aria-hidden="true" />
          <span>100% PROCEDURAL ENGINE</span>
        </div>
        <button
          type="button"
          className="tech-close-btn"
          onClick={onClose}
          aria-label="Close tech telemetry drawer"
        >
          <X size={14} weight="bold" aria-hidden="true" />
        </button>
      </div>

      <p className="tech-proof-line">
        <strong>0</strong> .glb meshes · <strong>0</strong> .mp3 audio files · Real-time Three.js
        PBR + Web Audio Synth
      </p>

      <div className="tech-stats-grid">
        <div className="tech-stat">
          <span className="tech-stat-label">FRAME RATE</span>
          <span className="tech-stat-val is-accent">{stats ? `${stats.fps} FPS` : '--'}</span>
        </div>
        <div className="tech-stat">
          <span className="tech-stat-label">PHYSICS</span>
          <span className="tech-stat-val">{stats ? `${stats.physicsHz} Hz` : '120 Hz'}</span>
        </div>
        <div className="tech-stat">
          <span className="tech-stat-label">TRIANGLES</span>
          <span className="tech-stat-val">
            {stats ? `${(stats.triangles / 1000).toFixed(1)}k` : '--'}
          </span>
        </div>
        <div className="tech-stat">
          <span className="tech-stat-label">DRAW CALLS</span>
          <span className="tech-stat-val">{stats ? stats.drawCalls : '--'}</span>
        </div>
        <div className="tech-stat">
          <span className="tech-stat-label">GEOMETRIES</span>
          <span className="tech-stat-val">{stats ? stats.geometries : '--'}</span>
        </div>
        <div className="tech-stat">
          <span className="tech-stat-label">TEXTURES</span>
          <span className="tech-stat-val">{stats ? stats.textures : '--'}</span>
        </div>
      </div>

      <div className="tech-footer-meta">
        <Cpu size={13} weight="regular" aria-hidden="true" />
        <span>
          {vehicle.id} · DPR {stats?.dpr ?? 1} · {stats?.graphicsQuality.toUpperCase() ?? 'HIGH'}
        </span>
      </div>
    </aside>
  );
}
