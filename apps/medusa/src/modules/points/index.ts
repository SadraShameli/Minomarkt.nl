import { Module } from '@medusajs/framework/utils';

import { PointsService } from './service';

export const POINTS_MODULE = 'points';

export default Module(POINTS_MODULE, { service: PointsService });
