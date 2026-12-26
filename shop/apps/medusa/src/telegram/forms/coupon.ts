import { ActionCode } from '@minomarkt/emails/chat/buttons';
import { DiscountKind } from '@minomarkt/money';
import { dayOf } from '@minomarkt/shared/dates';
import type { Day } from '@minomarkt/shared/shapes/basics';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import {
    CouponCode,
    CouponDiscount,
    CouponInput,
} from '../../workflows/customers/coupon-input.ts';
import {
    CouponQuestion,
    readCoupons,
} from '../../workflows/customers/read/coupons.ts';
import { startMakingCoupon } from '../../workflows/customers/start-coupon.ts';
import { readBody } from '../../workflows/settings/input.ts';
import { showQuestion } from '../confirm.ts';
import type { ShopContext } from '../context.ts';
import type { Screen } from '../screen.ts';
import { type Answers, answerOf, type Form } from './base.ts';
import { type DiscountValue, FieldKind } from './values.ts';

const LONGEST_CODE = 32;
const HUNDREDTHS = 100;

function discountOf(value: DiscountValue): CouponDiscount {
    return 'percent' in value
        ? {
              kind: DiscountKind.Percent,
              percentHundredths: Math.round(value.percent * HUNDREDTHS),
          }
        : { amountCents: value.amountCents, kind: DiscountKind.Fixed };
}

async function checkCode(
    { shop: { scope } }: ShopContext,
    typed: unknown,
): Promise<string | null> {
    const code = CouponCode.safeParse(typed);
    if (!code.success) {
        return 'Een code heeft 3 tot 32 letters, cijfers, streepjes of lage streepjes, en begint met een letter of cijfer.';
    }
    const { coupons } = await readCoupons(
        scope,
        CouponQuestion.parse({ words: code.data }),
    );
    return coupons.some(({ coupon }) => coupon.code === code.data)
        ? 'Deze code bestaat al. Kies een andere.'
        : null;
}

const isAboveZero = async (_: ShopContext, value: unknown) =>
    typeof value === 'number' && value > 0
        ? null
        : 'Stuur een getal boven nul, of een streepje (-) om het over te slaan.';

const CODE = {
    check: checkCode,
    example: 'Bijvoorbeeld ZOMER10.',
    key: 'code',
    kind: FieldKind.Text,
    label: 'Welke code gebruiken klanten?',
    longest: LONGEST_CODE,
} as const;

const DISCOUNT = {
    check: async (_: ShopContext, value: unknown) =>
        CouponDiscount.safeParse(discountOf(value as DiscountValue)).success
            ? null
            : 'Stuur een percentage van 1% tot 100%, of een bedrag boven nul.',
    example: 'Stuur bijvoorbeeld 10% of een vast bedrag zoals 7,50.',
    key: 'discount',
    kind: FieldKind.Discount,
    label: 'Hoeveel korting krijgen klanten?',
} as const;

const TIMES = {
    check: isAboveZero,
    example:
        'Vul het maximum voor alle klanten samen in, bijvoorbeeld 100.',
    isOptional: true,
    key: 'times',
    kind: FieldKind.Whole,
    label: 'Hoe vaak mag de code worden gebruikt?',
} as const;

const LAST_DAY = {
    check: async (_: ShopContext, day: unknown) =>
        typeof day === 'string' && day >= dayOf(new Date())
            ? null
            : 'Deze dag is voorbij. Stuur vandaag of een latere dag.',
    example: 'Stuur een einddatum, bijvoorbeeld 31-12.',
    isOptional: true,
    key: 'lastDay',
    kind: FieldKind.Day,
    label: 'Tot en met welke datum is de code geldig?',
} as const;

const MINIMUM = {
    check: isAboveZero,
    example: 'Stuur een bedrag, bijvoorbeeld 15,00.',
    isOptional: true,
    key: 'minimum',
    kind: FieldKind.Amount,
    label: 'Wat is het minimale bestelbedrag?',
} as const;

export function couponOf(answers: Answers): CouponInput {
    const discount = answerOf(answers, DISCOUNT);
    const endsOn: Day | null = answerOf(answers, LAST_DAY);
    return readBody(CouponInput, {
        code: answerOf(answers, CODE),
        conditions: {
            allowedEmails: [],
            maximumCents: null,
            maximumPieces: null,
            minimumCents: answerOf(answers, MINIMUM),
            notCategoryIds: [],
            notDishIds: [],
            notWithOffers: false,
            onlyCategoryIds: [],
            onlyDishIds: [],
            standsAlone: false,
            timesInTotal: answerOf(answers, TIMES),
            timesPerPerson: null,
        },
        discount: discount === null ? null : discountOf(discount),
        endsOn,
        startsOn: null,
    });
}

async function askToMake(
    { shop: { person, scope } }: ShopContext,
    answers: Answers,
): Promise<Screen> {
    const coupon = couponOf(answers);
    return showQuestion(
        () =>
            startMakingCoupon(
                scope,
                { channel: Channel.Telegram, person },
                coupon,
            ),
        {
            action: StaffAction.CouponMake,
            code: ActionCode.CouponMake,
            look: {
                no: '‹ Nee, terug',
                title: 'Wil je deze kortingscode maken?',
                yes: 'Ja, maak de code',
            },
        },
    );
}

export const couponForm: Form = {
    fields: [CODE, DISCOUNT, TIMES, LAST_DAY, MINIMUM],
    finish: askToMake,
    name: 'coupon',
    title: 'Nieuwe kortingscode',
};
