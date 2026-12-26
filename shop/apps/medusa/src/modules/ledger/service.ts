import { MedusaService } from '@medusajs/framework/utils';
import { AmountRow } from './models/amount-row.ts';
import { VatRate } from './models/vat-rate.ts';

export class LedgerService extends MedusaService({ AmountRow, VatRate }) {}
