import { problemText } from '@minomarkt/emails/chat/problems';
import {
    ButtonText,
    Notice,
    shortDayText,
    shortMomentText,
    STATE_SIGNS,
    StrangerText,
} from '@minomarkt/emails/chat/texts';
import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';
import { OrderState } from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

const AT = '2027-01-09T16:30:00.000Z';
const named = { id: 'invented_1', name: 'Kebab' };
const time = { day: '2027-01-09', end: '17:45', start: '17:30' };
const coupon = { code: 'ZOMER' };
const nothing = { at: null, person: null, state: null };

const problems: {
    readonly [Code in ProblemCode]: Extract<
        ShopProblem,
        { code: Code }
    >['values'];
} = {
    [ProblemCode.OrderingOff]: { reopensAt: AT },
    [ProblemCode.TotalChanged]: { changes: [], newCents: 1200, oldCents: 1000 },
    [ProblemCode.CartEmpty]: {},
    [ProblemCode.CartAlreadyOrdered]: { address: '/bestelling/1' },
    [ProblemCode.DetailsMissing]: {
        fields: [{ fault: 'required', field: 'phone' }],
    },
    [ProblemCode.InvalidPhone]: {},
    [ProblemCode.InvalidEmail]: {},
    [ProblemCode.PickupNotConfirmed]: {},
    [ProblemCode.TimeMissing]: {},
    [ProblemCode.TimeInvalid]: {},
    [ProblemCode.TimeFull]: time,
    [ProblemCode.TimeNotOffered]: time,
    [ProblemCode.DayClosed]: { day: time.day },
    [ProblemCode.PreorderOtherDay]: { day: time.day, dish: named },
    [ProblemCode.PreorderTooLate]: { deadline: AT, dish: named },
    [ProblemCode.NoTimeLeft]: {},
    [ProblemCode.DishOff]: { dish: named },
    [ProblemCode.ChoiceOff]: { choice: named, dish: named, group: named },
    [ProblemCode.ChoiceRequired]: { dish: named, group: named },
    [ProblemCode.ChoiceTooFew]: { dish: named, group: named, minimum: 1 },
    [ProblemCode.ChoiceTooMany]: { dish: named, group: named, maximum: 2 },
    [ProblemCode.NotEnoughStock]: { item: named, left: 1 },
    [ProblemCode.HasYourAllergen]: {
        allergens: [{ id: 'invented_2', name: 'melk' }],
        choice: null,
        dish: named,
    },
    [ProblemCode.PackageIncomplete]: { package: named },
    [ProblemCode.DishGone]: { dish: named },
    [ProblemCode.LineGone]: {},
    [ProblemCode.PackageGone]: {},
    [ProblemCode.TooManyItems]: { maximum: 50 },
    [ProblemCode.TooManyOfDish]: { dish: named, maximum: 20 },
    [ProblemCode.TooHeavy]: { maximumKg: 30 },
    [ProblemCode.TooManyAttempts]: {
        limit: 'admin_interaction',
        waitSeconds: 61,
    },
    [ProblemCode.CouponUnknown]: coupon,
    [ProblemCode.CouponExpired]: { ...coupon, moment: 'after' },
    [ProblemCode.CouponMinimum]: { ...coupon, amountCents: 1500 },
    [ProblemCode.CouponMaximum]: { ...coupon, amountCents: 1500 },
    [ProblemCode.CouponUsed]: coupon,
    [ProblemCode.CouponStandsAlone]: coupon,
    [ProblemCode.CouponNotForThese]: coupon,
    [ProblemCode.CouponNotForAll]: coupon,
    [ProblemCode.CouponNotOnOffer]: coupon,
    [ProblemCode.CouponEmail]: { ...coupon, address: 'missing' },
    [ProblemCode.CouponAlreadyAdded]: coupon,
    [ProblemCode.PointsTooFew]: { balance: 10 },
    [ProblemCode.PointsMinimum]: { minimum: 100 },
    [ProblemCode.PointsMaximum]: { maximum: 500 },
    [ProblemCode.PaymentNotPossible]: {},
    [ProblemCode.PaymentUnanswered]: {},
    [ProblemCode.RefundTooMuch]: { maximumCents: 1500 },
    [ProblemCode.RefundWaiting]: {},
    [ProblemCode.RefundRefused]: {},
    [ProblemCode.NotAllowed]: {},
    [ProblemCode.NeedsConfirmation]: {
        code: 'invented',
        expiresAt: AT,
        lines: [],
        orders: null,
    },
    [ProblemCode.ConfirmationUsed]: {},
    [ProblemCode.ConfirmationExpired]: {},
    [ProblemCode.AlreadyDone]: nothing,
    [ProblemCode.NotPossibleNow]: nothing,
    [ProblemCode.ChangedMeanwhile]: { ...nothing, start: AT },
    [ProblemCode.StockChanged]: { name: 'Soep', now: 7 },
    [ProblemCode.StillUsed]: { by: [named] },
    [ProblemCode.ConditionCircle]: { groups: [named] },
    [ProblemCode.LinkUsed]: {},
    [ProblemCode.LinkExpired]: {},
    [ProblemCode.LinkUnknown]: {},
    [ProblemCode.SignInFailed]: {},
    [ProblemCode.WrongPassword]: {},
    [ProblemCode.PasswordTooShort]: { minimum: 12 },
    [ProblemCode.AddressInUse]: {},
    [ProblemCode.GoogleInUse]: {},
    [ProblemCode.GoogleUnconfirmed]: {},
    [ProblemCode.SecondStepNeeded]: {},
    [ProblemCode.MailLimit]: { period: 'day' },
    [ProblemCode.MessageOff]: { kind: 'order_ready' },
    [ProblemCode.PostcodeInvalid]: {},
    [ProblemCode.PostcodeUnknown]: {},
    [ProblemCode.PostcodeUnavailable]: {},
    [ProblemCode.NotFound]: {},
    [ProblemCode.Busy]: {},
};

const texts = Object.entries(problems).map(
    ([code, values]) =>
        [code, problemText({ code, values } as ShopProblem)] as const,
);

describe('a refusal', () => {
    it.each(texts)('%s is one or more whole Dutch sentences', (_, text) => {
        expect(text).toMatch(/^[A-Z].*\.$/);
        expect(text).not.toMatch(/undefined|null|\[object|wp-admin/);
    });

    it('has a text for every code', () => {
        expect(texts.map(([code]) => code).toSorted()).toEqual(
            Object.values(ProblemCode).toSorted(),
        );
    });

    it('names the state, the person and the Dutch time', () => {
        expect(
            problemText({
                code: ProblemCode.AlreadyDone,
                values: {
                    at: AT,
                    person: 'Invented Person',
                    state: OrderState.Ready,
                },
            }),
        ).toBe(
            'Dit was al gedaan. De status is nu: Klaar voor afhalen, door Invented Person, om 17:30.',
        );
    });

    it('never shows a state that it does not know', () => {
        expect(
            problemText({
                code: ProblemCode.NotPossibleNow,
                values: { ...nothing, state: 'invented_state' },
            }),
        ).toBe('Dit kan nu niet.');
    });
});

describe('the other texts', () => {
    it('name no wp-admin', () => {
        const all = [Notice, ButtonText, StrangerText].flatMap((list) =>
            Object.values(list),
        );
        expect(all.join(' ')).not.toMatch(/wp-admin/i);
    });

    it('has a sign for every state', () => {
        expect(Object.keys(STATE_SIGNS).toSorted()).toEqual(
            Object.values(OrderState).toSorted(),
        );
    });

    it('writes days and moments short, in Dutch time', () => {
        expect(shortDayText('2027-01-09')).toBe('9 jan 2027');
        expect(shortMomentText('2027-07-09T22:30:00.000Z')).toBe(
            '10 jul 2027 00:30',
        );
    });
});
