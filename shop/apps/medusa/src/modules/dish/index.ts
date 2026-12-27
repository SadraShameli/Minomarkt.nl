import { Module } from '@medusajs/framework/utils';

import { DishService } from './service.ts';

export const DISH_MODULE = 'dish';

export default Module(DISH_MODULE, { service: DishService });
