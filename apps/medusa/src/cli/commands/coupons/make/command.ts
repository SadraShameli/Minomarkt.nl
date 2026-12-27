import { DiscountKind } from '@minomarkt/money';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { defineCommand } from 'citty';
import { z } from 'zod';

import { ui } from '~/cli/ui';
import { change, CHANGE_ARGS } from '~/cli/work';
import { logFault } from '~/modules/staff/access/log-fault';
import { couponOf } from '~/telegram/forms/coupon';
import {
    type AskedField,
    FieldKind,
    type FieldValue,
    readAnswer,
} from '~/telegram/forms/values';
import {
    readCouponNames,
    requirePossible,
} from '~/workflows/customers/check-coupon-change';
import { CouponWork } from '~/workflows/customers/coupon-input';
import { couponLines } from '~/workflows/customers/coupon-lines';
import { carryOut } from '~/workflows/customers/start-coupon';

const PERCENT_AT_END = /\s*%$/;

const NewCoupon = z
    .object({
        amount: z.string(),
        code: z.string().trim().min(1),
        kind: z.enum([DiscountKind.Percent, DiscountKind.Fixed]),
        limit: z.string().optional(),
        minimum: z.string().optional(),
        until: z.string().optional(),
    })
    .transform(
        ({ amount, code, kind, limit, minimum, until }, context) => {
            const now = new Date();
            const read = (
                name: string,
                field: AskedField,
                typed = '',
            ): FieldValue | null => {
                const answer = readAnswer(field, typed, now);
                if (!answer.isValid) {
                    context.addIssue({ code: 'custom', path: [name] });
                    return null;
                }
                return answer.value;
            };
            const isOptional = true;
            return {
                code,
                discount:
                    kind === DiscountKind.Percent
                        ? read(
                              'amount',
                              { kind: FieldKind.Discount },
                              `${amount.replace(PERCENT_AT_END, '')}%`,
                          )
                        : toDiscount(
                              read(
                                  'amount',
                                  { kind: FieldKind.Amount },
                                  amount,
                              ),
                          ),
                lastDay: read(
                    'until',
                    { isOptional, kind: FieldKind.Day },
                    until,
                ),
                minimum: read(
                    'minimum',
                    { isOptional, kind: FieldKind.Amount },
                    minimum,
                ),
                times: read(
                    'limit',
                    { isOptional, kind: FieldKind.Whole },
                    limit,
                ),
            };
        },
    );

type NewCoupon = z.infer<typeof NewCoupon>;

function toDiscount(value: FieldValue | null): FieldValue | null {
    return typeof value === 'number' ? { amountCents: value } : null;
}

function makingOf(answers: NewCoupon) {
    return {
        coupon: couponOf(answers),
        promotionId: null,
        work: CouponWork.Make,
    } as const;
}

export const command = defineCommand({
    args: {
        ...CHANGE_ARGS,
        amount: {
            description: 'Percentage or euros, such as 10 or 7,50',
            required: true,
            type: 'string',
        },
        code: {
            description: 'What the customer types',
            required: true,
            type: 'string',
        },
        kind: {
            description: 'What the amount means',
            options: [DiscountKind.Percent, DiscountKind.Fixed],
            required: true,
            type: 'enum',
        },
        limit: { description: 'How often in total', type: 'string' },
        minimum: {
            description: 'Smallest order amount in euros',
            type: 'string',
        },
        until: { description: 'The last day', type: 'string' },
    },
    meta: { description: 'Make a coupon', name: 'make' },
    run: ({ args }) =>
        change(args, {
            action: StaffAction.CouponMake,
            input: NewCoupon,
            preview: async (scope, answers) => {
                const making = makingOf(answers);
                await requirePossible(scope, making);
                ui.lines([
                    'Deze kortingscode zou worden gemaakt:',
                    ...couponLines(
                        making.coupon,
                        await readCouponNames(scope, making.coupon),
                    ),
                ]);
            },
            run: async ({ person, scope }, answers) => {
                const act = { channel: Channel.System, person };
                const making = makingOf(answers);
                await logFault(
                    scope,
                    act,
                    { action: StaffAction.CouponMake, subject: null },
                    () => carryOut(scope, act, making),
                );
                ui.lines([`Kortingscode ${making.coupon.code} is gemaakt.`]);
            },
        }),
});
