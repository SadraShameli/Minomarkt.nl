import { Module } from '@medusajs/framework/utils';

import { OrdersService } from './service.ts';

export const ORDERS_MODULE = 'orders';

export default Module(ORDERS_MODULE, { service: OrdersService });
