import { MedusaService } from '@medusajs/framework/utils';
import type { Day, VatRate as Rate } from '@minomarkt/shared/shapes/basics';
import { VatClass } from '@minomarkt/shared/values/order';

import { AmountRow } from './models/amount-row.ts';
import { VatRate } from './models/vat-rate.ts';

export type VatRates = Readonly<Record<VatClass, Rate>>;

export class LedgerService extends MedusaService({ AmountRow, VatRate }) {
    async readRates(day: Day): Promise<VatRates> {
        const rows = await this.listVatRates(
            { valid_from: { $lte: day } },
            { order: { valid_from: 'ASC' } },
        );
        const rates = new Map(rows.map((row) => [row.class, row.rate]));
        const rateOf = (vatClass: VatClass): Rate => {
            const rate = rates.get(vatClass);
            if (rate === undefined) {
                throw new Error(`No VAT rate for ${vatClass} on ${day}.`);
            }
            return rate;
        };
        return {
            [VatClass.Low]: rateOf(VatClass.Low),
            [VatClass.High]: rateOf(VatClass.High),
        };
    }
}
