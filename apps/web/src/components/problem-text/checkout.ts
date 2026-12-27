import { timeOf } from '@minomarkt/shared/dates';
import { dayWithoutYearText } from '@minomarkt/shared/format';
import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import type { Moment } from '@minomarkt/shared/shapes/basics';
import type {
    ProblemValues,
    ShopProblem,
} from '@minomarkt/shared/shapes/problem';

import type { ShopWords } from './shop-words';

export const ProblemPlace = {
    Field: 'field',
    Message: 'message',
    Page: 'page',
    Window: 'window',
} as const;

export type ProblemPlace = (typeof ProblemPlace)[keyof typeof ProblemPlace];

export const CheckoutField = {
    Email: 'email',
    FirstName: 'firstName',
    LastName: 'lastName',
    Note: 'note',
    Phone: 'phone',
    Pickup: 'pickup',
    PickupConfirmed: 'pickupConfirmed',
    Time: 'time',
} as const;

export type CheckoutField = (typeof CheckoutField)[keyof typeof CheckoutField];

export type CheckoutProblemText =
    | {
          readonly field: CheckoutField;
          readonly place: typeof ProblemPlace.Field;
          readonly text: string;
      }
    | {
          readonly place: Exclude<ProblemPlace, typeof ProblemPlace.Field>;
          readonly text: string;
      };

type MissingDetail = ProblemValues<
    typeof ProblemCode.DetailsMissing
>['fields'][number];

const TYPED_FIELDS = [
    CheckoutField.FirstName,
    CheckoutField.LastName,
    CheckoutField.Phone,
    CheckoutField.Email,
    CheckoutField.Note,
] as const;

function atField(field: CheckoutField, text: string): CheckoutProblemText {
    return { field, place: ProblemPlace.Field, text };
}

function asMessage(text: string): CheckoutProblemText {
    return { place: ProblemPlace.Message, text };
}

function onPage(text: string): CheckoutProblemText {
    return { place: ProblemPlace.Page, text };
}

export function orderingOffText(
    reopensAt: Moment | null,
    { common, locale, shop }: ShopWords,
): string {
    return reopensAt === null
        ? shop('orderingOff')
        : shop('orderingOffUntil', {
              moment: common('dayAndTime', {
                  day: dayWithoutYearText(reopensAt, locale),
                  time: timeOf(new Date(reopensAt)),
              }),
          });
}

function invalidText(
    field: CheckoutField,
    { common, shop }: ShopWords,
): string {
    if (field === CheckoutField.Phone) {
        return shop('validPhone');
    }
    return field === CheckoutField.Email
        ? common('invalidEmail')
        : shop('checkDetails');
}

function detailText(
    detail: MissingDetail,
    words: ShopWords,
): CheckoutProblemText {
    const { shop } = words;
    const field = TYPED_FIELDS.find((typed) => typed === detail.field);
    if (field === undefined) {
        return asMessage(shop('checkDetails'));
    }
    switch (detail.fault) {
        case DetailFault.Required: {
            return atField(field, shop(`required.${field}`));
        }
        case DetailFault.TooLong: {
            return atField(field, shop('tooLong', { maximum: detail.maximum }));
        }
        case DetailFault.Invalid: {
            return atField(field, invalidText(field, words));
        }
    }
}

export function checkoutProblemTexts(
    problem: ShopProblem,
    words: ShopWords,
): readonly CheckoutProblemText[] | null {
    const { common, shop } = words;
    switch (problem.code) {
        case ProblemCode.OrderingOff: {
            return [
                asMessage(orderingOffText(problem.values.reopensAt, words)),
            ];
        }
        case ProblemCode.TotalChanged: {
            return [{ place: ProblemPlace.Window, text: shop('totalChanged') }];
        }
        case ProblemCode.CartEmpty: {
            return [onPage(shop('cartEmpty'))];
        }
        case ProblemCode.CartAlreadyOrdered: {
            return [onPage(shop('alreadyOrdered'))];
        }
        case ProblemCode.DetailsMissing: {
            return problem.values.fields.map((detail) =>
                detailText(detail, words),
            );
        }
        case ProblemCode.InvalidPhone: {
            return [atField(CheckoutField.Phone, shop('validPhone'))];
        }
        case ProblemCode.InvalidEmail: {
            return [atField(CheckoutField.Email, common('invalidEmail'))];
        }
        case ProblemCode.PickupNotConfirmed: {
            return [
                atField(CheckoutField.PickupConfirmed, shop('confirmPickup')),
            ];
        }
        case ProblemCode.TimeMissing: {
            return [atField(CheckoutField.Time, shop('timeMissing'))];
        }
        case ProblemCode.TimeFull: {
            return [atField(CheckoutField.Time, shop('timeFull'))];
        }
        case ProblemCode.TimeInvalid:
        case ProblemCode.TimeNotOffered:
        case ProblemCode.DayClosed: {
            return [atField(CheckoutField.Time, shop('timeOff'))];
        }
        case ProblemCode.PreorderOtherDay: {
            return [atField(CheckoutField.Pickup, shop('preorderDays'))];
        }
        case ProblemCode.PreorderTooLate: {
            const { name } = problem.values.dish;
            return [asMessage(shop('preorderClosed', { name }))];
        }
        case ProblemCode.NoTimeLeft: {
            return [atField(CheckoutField.Pickup, shop('noTimes'))];
        }
        case ProblemCode.PaymentNotPossible: {
            return [onPage(shop('paymentFailed'))];
        }
        case ProblemCode.PaymentUnanswered: {
            return [onPage(shop('paymentWaits'))];
        }
        case ProblemCode.Busy: {
            return [asMessage(shop('busy'))];
        }
        default: {
            return null;
        }
    }
}
