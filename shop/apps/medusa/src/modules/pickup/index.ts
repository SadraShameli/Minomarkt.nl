import { Module } from '@medusajs/framework/utils';

import { PickupService } from './service.ts';

export const PICKUP_MODULE = 'pickup';

export default Module(PICKUP_MODULE, { service: PickupService });
