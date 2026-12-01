import { PaintOption, TrimOption, VehicleModule } from '../types';
import { Ferrari488PistaModel } from './Ferrari488PistaModel';

export const createVehicleModel: VehicleModule['createVehicleModel'] = (
  initialPaint: PaintOption,
  initialTrim: TrimOption
) => new Ferrari488PistaModel(initialPaint, initialTrim);

export { Ferrari488PistaModel };
