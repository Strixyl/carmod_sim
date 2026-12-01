import { PaintOption, TrimOption, VehicleModule } from '../types';
import { GtrCarModel } from './GtrR35Model';

export const createVehicleModel: VehicleModule['createVehicleModel'] = (
  initialPaint: PaintOption,
  initialTrim: TrimOption
) => new GtrCarModel(initialPaint, initialTrim);

export { GtrCarModel };
