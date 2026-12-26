import * as z from 'zod';

import { PickupForSite } from '../shapes/site-settings.ts';

const { shape } = PickupForSite;

export const PickupSettings = z.object({
    slotMinutes: shape.slotMinutes.default(15),
    ordersPerSlot: shape.ordersPerSlot.default(5),
    leadMinutes: shape.leadMinutes.default(30),
    holdMinutes: shape.holdMinutes.default(15),
    daysAhead: shape.daysAhead.default(7),
});

export type PickupSettings = z.infer<typeof PickupSettings>;
