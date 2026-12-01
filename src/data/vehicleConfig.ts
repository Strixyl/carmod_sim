export {
  formatCurrency,
  type PaintId,
  type PaintOption,
  type TrimId,
  type TrimOption,
  type TrimPhysicsConfig,
  type TrimVisualConfig,
  type VehicleSpec,
} from '../vehicles/types';

export {
  GTR_R35_DEFINITION,
  GTR_R35_PAINTS as PAINT_OPTIONS,
  GTR_R35_TRIMS as TRIM_OPTIONS,
} from '../vehicles/gtr-r35-lbworks/config';

import { GTR_R35_DEFINITION } from '../vehicles/gtr-r35-lbworks/config';

export const VEHICLE_IDENTITY = GTR_R35_DEFINITION.identity;
