import { FERRARI_488_DEFINITION } from './ferrari-488-pista/config';
import { GTR_R35_DEFINITION } from './gtr-r35-lbworks/config';
import { AVENTADOR_DEFINITION } from './lamborghini-aventador/config';
import { LEXUS_RCF_DEFINITION } from './lexus-rcf/config';
import { MCLAREN_765LT_DEFINITION } from './mclaren-765lt/config';
import { PORSCHE_GT2RS_DEFINITION } from './porsche-911-gt2rs/config';
import { VehicleDefinition, VehicleId, VehicleModule } from './types';

export interface VehicleRegistryEntry {
  definition: VehicleDefinition;
  /** Lazy dynamic import() loader — Vite automatically code-splits every car into its own chunk! */
  loadModel?: () => Promise<VehicleModule>;
}

/**
 * Central Vehicle Registry — all 6 procedural vehicles are playable & lazily code-split!
 * To add Car #7+:
 *   1. Create `src/vehicles/<car-id>/config.ts`, `<CarName>Model.ts`, and `index.ts`
 *   2. Register `{ definition, loadModel: () => import('./<car-id>') }` below.
 */
export const VEHICLE_REGISTRY: VehicleRegistryEntry[] = [
  {
    definition: GTR_R35_DEFINITION,
    loadModel: () => import('./gtr-r35-lbworks'),
  },
  {
    definition: PORSCHE_GT2RS_DEFINITION,
    loadModel: () => import('./porsche-911-gt2rs'),
  },
  {
    definition: AVENTADOR_DEFINITION,
    loadModel: () => import('./lamborghini-aventador'),
  },
  {
    definition: LEXUS_RCF_DEFINITION,
    loadModel: () => import('./lexus-rcf'),
  },
  {
    definition: MCLAREN_765LT_DEFINITION,
    loadModel: () => import('./mclaren-765lt'),
  },
  {
    definition: FERRARI_488_DEFINITION,
    loadModel: () => import('./ferrari-488-pista'),
  },
];

export const DEFAULT_VEHICLE_ID: VehicleId = 'gtr-r35-lbworks';

export function getVehicleEntry(id: VehicleId): VehicleRegistryEntry {
  return (
    VEHICLE_REGISTRY.find((entry) => entry.definition.id === id) ?? VEHICLE_REGISTRY[0]
  );
}

export function getReadyVehicleEntries(): VehicleRegistryEntry[] {
  return VEHICLE_REGISTRY.filter((e) => e.definition.status === 'ready' && Boolean(e.loadModel));
}
