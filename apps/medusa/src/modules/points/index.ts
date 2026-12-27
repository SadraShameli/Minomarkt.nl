import { Module } from '@medusajs/framework/utils';

import { PointsService } from './service.ts';

export const POINTS_MODULE = 'points';

export default Module(POINTS_MODULE, { service: PointsService });
