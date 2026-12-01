import { PaintOption, TrimOption, VehicleModule } from '../types';
import { McLaren765ltModel } from './McLaren765ltModel';

export const createVehicleModel: VehicleModule['createVehicleModel'] = (
  initialPaint: PaintOption,
  initialTrim: TrimOption
) => new McLaren765ltModel(initialPaint, initialTrim);

export { McLaren765ltModel };
