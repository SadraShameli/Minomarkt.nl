import { Module } from '@medusajs/framework/utils';

import { LedgerService } from './service.ts';

export const LEDGER_MODULE = 'ledger';

export default Module(LEDGER_MODULE, { service: LedgerService });
