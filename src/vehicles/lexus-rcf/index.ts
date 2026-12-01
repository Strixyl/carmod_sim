import { PaintOption, TrimOption, VehicleModule } from '../types';
import { LexusRcfModel } from './LexusRcfModel';

export const createVehicleModel: VehicleModule['createVehicleModel'] = (
  initialPaint: PaintOption,
  initialTrim: TrimOption
) => new LexusRcfModel(initialPaint, initialTrim);

export { LexusRcfModel };
