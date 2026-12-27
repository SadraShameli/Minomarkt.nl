import { DiscountKind } from '@minomarkt/money';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { logFault } from '~/modules/staff/access/log-fault';
import { couponOf } from '~/telegram/forms/coupon';
import {
    type AskedField,
    FieldKind,
    type FieldValue,
    readAnswer,
} from '~/telegram/forms/values';
import { STATE_TEXTS } from '~/telegram/screens/coupon';
import {
    readCouponNames,
    requirePossible,
} from '~/workflows/customers/check-coupon-change';
import {
    type CouponInput,
    CouponWork,
} from '~/workflows/customers/coupon-input';
import {
    conditionLines,
    couponLines,
} from '~/workflows/customers/coupon-lines';
import {
    type CouponForStaff,
    CouponQuestion,
    readCoupons,
} from '~/workflows/customers/read/coupons';
import { carryOut } from '~/workflows/customers/start-coupon';

import {
    type CommandContext,
    defineCommand,
    defineWork,
    NoInput,
    personFrom,
    type Row,
} from '../shop-runner/define-command.ts';

const PERCENT_AT_END = /\s*%$/;

const NewCoupon = z
    .strictObject({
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

async function conditionsOf(
    { scope }: CommandContext,
    coupon: CouponInput,
): Promise<string> {
    const names = await readCouponNames(scope, coupon);
    const conditions = { ...coupon.conditions, allowedEmails: [] };
    return conditionLines({ ...coupon, conditions }, names).join(' ');
}

async function rowOf(
    context: CommandContext,
    { coupon, discount, isWelcomeNow, state, used }: CouponForStaff,
): Promise<Row> {
    return {
        code: coupon.code,
        korting: discount,
        staat: STATE_TEXTS[state],
        gebruikt: used,
        welkomstaanbieding: isWelcomeNow,
        'alleen voor zoveel adressen':
            coupon.conditions.allowedEmails.length > 0
                ? coupon.conditions.allowedEmails.length
                : null,
        voorwaarden: (await conditionsOf(context, coupon)) || null,
    };
}

export default defineCommand({
    summary: 'Kortingscodes',
    works: {
        list: defineWork({
            action: StaffAction.CouponMake,
            changes: false,
            input: NoInput,
            run: async (context) => {
                const { coupons } = await readCoupons(
                    context.scope,
                    CouponQuestion.parse({ page: context.page }),
                );
                return {
                    rows: await Promise.all(
                        coupons.map((coupon) => rowOf(context, coupon)),
                    ),
                };
            },
            summary:
                'Toont de kortingscodes met staat en gebruik, 20 per pagina',
        }),
        make: defineWork({
            action: StaffAction.CouponMake,
            changes: true,
            input: NewCoupon,
            run: async (context, answers) => {
                const { scope } = context;
                const act = {
                    channel: Channel.System,
                    person: personFrom(context),
                };
                const change = makingOf(answers);
                await logFault(
                    scope,
                    act,
                    { action: StaffAction.CouponMake, subject: null },
                    () => carryOut(scope, act, change),
                );
                return {
                    lines: [`Kortingscode ${change.coupon.code} is gemaakt.`],
                };
            },
            summary:
                'Maakt een kortingscode: code= kind=percent|fixed amount= [minimum=] [limit=] [until=<laatste dag>]',
            test: async ({ scope }, answers) => {
                const change = makingOf(answers);
                await requirePossible(scope, change);
                return {
                    lines: [
                        'Deze kortingscode zou worden gemaakt:',
                        ...couponLines(
                            change.coupon,
                            await readCouponNames(scope, change.coupon),
                        ),
                    ],
                };
            },
        }),
    },
});
