import { PaintOption, TrimOption, VehicleModule } from '../types';
import { PorscheGt2RsModel } from './PorscheGt2RsModel';

export const createVehicleModel: VehicleModule['createVehicleModel'] = (
  initialPaint: PaintOption,
  initialTrim: TrimOption
) => new PorscheGt2RsModel(initialPaint, initialTrim);

export { PorscheGt2RsModel };
