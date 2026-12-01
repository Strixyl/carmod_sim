import { PaintOption, TrimOption, VehicleModule } from '../types';
import { AventadorSvjModel } from './AventadorSvjModel';

export const createVehicleModel: VehicleModule['createVehicleModel'] = (
  initialPaint: PaintOption,
  initialTrim: TrimOption
) => new AventadorSvjModel(initialPaint, initialTrim);

export { AventadorSvjModel };
