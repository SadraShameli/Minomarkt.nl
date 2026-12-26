import { MedusaService } from '@medusajs/framework/utils';
import { PickupBooking } from './models/pickup-booking.ts';
import { PickupDay } from './models/pickup-day.ts';

export class PickupService extends MedusaService({
    PickupBooking,
    PickupDay,
}) {}
