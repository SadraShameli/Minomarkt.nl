import * as z from 'zod';

import {
    AmountPart,
    TotalChangeKind,
    TotalChangeSubject,
} from '../values/order.ts';
import { Cents, Id, Pieces, SignedCents, VatRate } from './basics.ts';

const columns = {
    grossCents: SignedCents,
    packageCents: SignedCents,
    couponCents: SignedCents,
    pointsCents: SignedCents,
    netCents: SignedCents,
    baseCents: SignedCents,
    vatCents: SignedCents,
};

export const AmountColumns = z.object(columns);
export type AmountColumns = z.infer<typeof AmountColumns>;

const WRONG_SUM = { error: 'amounts_do_not_add_up' };

function addsUp(amounts: AmountColumns): boolean {
    const discounts =
        amounts.packageCents + amounts.couponCents + amounts.pointsCents;
    return (
        amounts.netCents === amounts.grossCents - discounts &&
        amounts.netCents === amounts.baseCents + amounts.vatCents
    );
}

export const LineAmounts = z
    .object({
        lineId: Id,
        part: z.enum(AmountPart),
        vatRate: VatRate,
        pieces: z.int().nonnegative(),
        ...columns,
        coupons: z.array(z.object({ code: z.string(), cents: Cents })),
    })
    .refine(addsUp, WRONG_SUM);
export type LineAmounts = z.infer<typeof LineAmounts>;

export const RateAmounts = z
    .object({ part: z.enum(AmountPart), vatRate: VatRate, ...columns })
    .refine(addsUp, WRONG_SUM);
export type RateAmounts = z.infer<typeof RateAmounts>;

export const Amounts = z.object({
    lines: z.array(LineAmounts),
    rates: z.array(RateAmounts),
    total: z.object(columns).refine(addsUp, WRONG_SUM),
    coupons: z.array(
        z.object({
            code: z.string(),
            cents: Cents,
            pieces: Pieces.nullable(),
        }),
    ),
    packages: z.array(z.object({ key: Id, savingCents: Cents })),
    goodsCents: Cents,
    depositCents: Cents,
    pointsSpent: z.int().nonnegative(),
    pointsEarned: z.int().nonnegative(),
});
export type Amounts = z.infer<typeof Amounts>;

export const TotalChange = z.object({
    subject: z.enum(TotalChangeSubject),
    id: Id,
    name: z.string(),
    change: z.enum(TotalChangeKind),
    oldCents: SignedCents,
    newCents: SignedCents,
});
export type TotalChange = z.infer<typeof TotalChange>;
