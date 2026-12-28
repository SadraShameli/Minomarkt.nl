import { DiscountKind } from '@minomarkt/money';
import { Day } from '@minomarkt/shared/shapes/basics';
import { CouponConditions } from '@minomarkt/shared/shapes/coupon';
import { LONGEST_NOTE } from '@minomarkt/shared/values/lengths';
import { POINTS_DISCOUNT } from '@minomarkt/shared/values/order';
import { z } from 'zod';

const WHOLE_IN_HUNDREDTHS = 10_000;
const ERASED_ADDRESS = /^[\da-f]{64}$/;
const PATTERN = /^[^\s@,;]*@[^\s@,;]+$/;

const positiveCents = z.int().positive();

export const CouponWork = {
    Change: 'change',
    Delete: 'delete',
    Make: 'make',
    Stop: 'stop',
} as const;

export const CouponCode = z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z\d][\w-]{2,31}$/)
    .refine((code) => code !== POINTS_DISCOUNT.toUpperCase());

export const CouponDiscount = z.discriminatedUnion('kind', [
    z.strictObject({
        kind: z.literal(DiscountKind.Percent),
        percentHundredths: z.int().positive().max(WHOLE_IN_HUNDREDTHS),
    }),
    z.strictObject({
        amountCents: positiveCents,
        kind: z.literal(DiscountKind.Fixed),
    }),
    z.strictObject({
        amountCents: positiveCents,
        kind: z.literal(DiscountKind.PerProduct),
    }),
]);

export type CouponDiscount = z.infer<typeof CouponDiscount>;

export function isErasedAddress(entry: string): boolean {
    return ERASED_ADDRESS.test(entry);
}

function isAddress(entry: string): boolean {
    return (
        isErasedAddress(entry) ||
        (entry.includes('*')
            ? PATTERN.test(entry)
            : z.email().safeParse(entry).success)
    );
}

export const CouponInput = z
    .strictObject({
        code: CouponCode,
        conditions: CouponConditions,
        discount: CouponDiscount,
        endsOn: Day.nullable(),
        isWelcome: z.boolean().default(false),
        note: z.string().trim().max(LONGEST_NOTE).default(''),
        startsOn: Day.nullable(),
    })
    .superRefine(({ conditions, discount, endsOn, startsOn }, context) => {
        const refuse = (...path: (number | string)[]): void =>
            context.addIssue({ code: 'custom', path });
        if (conditions.minimumCents === 0) {
            refuse('conditions', 'minimumCents');
        }
        if (conditions.maximumCents === 0) {
            refuse('conditions', 'maximumCents');
        }
        if (
            discount.kind === DiscountKind.Fixed &&
            conditions.maximumPieces !== null
        ) {
            refuse('conditions', 'maximumPieces');
        }
        for (const [place, entry] of conditions.allowedEmails.entries()) {
            if (!isAddress(entry)) {
                refuse('conditions', 'allowedEmails', place);
            }
        }
        if (startsOn !== null && endsOn !== null && endsOn < startsOn) {
            refuse('endsOn');
        }
    });

export type CouponInput = z.infer<typeof CouponInput>;
