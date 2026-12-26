import type { SqlEntityManager } from '@medusajs/framework/mikro-orm/knex';
import type { DAL } from '@medusajs/framework/types';
import { MedusaService } from '@medusajs/framework/utils';
import type { RateAmounts } from '@minomarkt/shared/shapes/amounts';
import type { Day, VatRate as Rate } from '@minomarkt/shared/shapes/basics';
import {
    AmountPart,
    AmountRowKind,
    VatClass,
} from '@minomarkt/shared/values/order';
import { z } from 'zod';

import { AmountRow } from './models/amount-row.ts';
import { VatRate } from './models/vat-rate.ts';

export type VatRates = Readonly<Record<VatClass, Rate>>;

const ADD_UP_TAX_DAYS = `
    select kind, part, vat_rate as "vatRate",
        sum(net_cents) as "netCents", sum(vat_cents) as "vatCents"
    from amount_row
    where tax_day between ? and ? and deleted_at is null
    group by kind, part, vat_rate
`;

const KindSums = z.array(
    z.object({
        kind: z.enum(AmountRowKind),
        part: z.enum(AmountPart),
        vatRate: z.coerce.number().int(),
        netCents: z.coerce.number().int(),
        vatCents: z.coerce.number().int(),
    }),
);

export type KindSum = z.infer<typeof KindSums>[number];

const GeneratedService = MedusaService({ AmountRow, VatRate });

const AMOUNT_ROW_EDITS = [
    'updateAmountRows',
    'softDeleteAmountRows',
    'restoreAmountRows',
] as const;

for (const name of AMOUNT_ROW_EDITS) {
    Reflect.deleteProperty(GeneratedService.prototype, name);
}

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
    protected readonly baseRepository_: DAL.RepositoryService;

    constructor(container: { baseRepository: DAL.RepositoryService }) {
        super(container);
        this.baseRepository_ = container.baseRepository;
    }

    async addUpTaxDays(from: Day, to: Day): Promise<KindSum[]> {
        const rows = await this.baseRepository_.transaction<SqlEntityManager>(
            (manager) => manager.execute(ADD_UP_TAX_DAYS, [from, to]),
        );
        return KindSums.parse(rows);
    }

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
