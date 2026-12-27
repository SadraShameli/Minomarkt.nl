import { Module } from '@medusajs/framework/utils';

import { PaymentsService } from './service.ts';

export const PAYMENTS_MODULE = 'payments';

export default Module(PAYMENTS_MODULE, { service: PaymentsService });
