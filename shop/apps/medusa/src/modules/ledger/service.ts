import { MedusaService } from '@medusajs/framework/utils';
import type { RateAmounts } from '@minomarkt/shared/shapes/amounts';
import type { Day, VatRate as Rate } from '@minomarkt/shared/shapes/basics';
import { VatClass } from '@minomarkt/shared/values/order';

import { removeFunctions } from '~/lib/remove-functions';

import { AmountRow } from './models/amount-row.ts';
import { VatRate } from './models/vat-rate.ts';

export type VatRates = Readonly<Record<VatClass, Rate>>;

const GeneratedService = MedusaService({ AmountRow, VatRate });

const AMOUNT_ROW_EDITS = [
    'updateAmountRows',
    'softDeleteAmountRows',
    'restoreAmountRows',
] as const;

removeFunctions(GeneratedService, AMOUNT_ROW_EDITS);

type KeptFunctions = Omit<
    InstanceType<typeof GeneratedService>,
    (typeof AMOUNT_ROW_EDITS)[number]
>;

const ServiceWithoutRowEdits = GeneratedService as Pick<
    typeof GeneratedService,
    '$modelObjects'
> &
    (new (
        ...args: ConstructorParameters<typeof GeneratedService>
    ) => KeptFunctions);

export class LedgerService extends ServiceWithoutRowEdits {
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

    async readSums(orderId: string): Promise<RateAmounts[]> {
        const rows = await this.listAmountRows({ order_id: orderId });
        const sums = new Map<string, RateAmounts>();
        for (const row of rows) {
            const key = `${row.part}:${row.vat_rate}`;
            const sum = sums.get(key);
            sums.set(key, {
                part: row.part,
                vatRate: row.vat_rate,
                grossCents: (sum?.grossCents ?? 0) + row.gross_cents,
                packageCents: (sum?.packageCents ?? 0) + row.package_cents,
                couponCents: (sum?.couponCents ?? 0) + row.coupon_cents,
                pointsCents: (sum?.pointsCents ?? 0) + row.points_cents,
                netCents: (sum?.netCents ?? 0) + row.net_cents,
                baseCents: (sum?.baseCents ?? 0) + row.base_cents,
                vatCents: (sum?.vatCents ?? 0) + row.vat_cents,
            });
        }
        return [...sums.values()];
    }
}
