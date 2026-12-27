import { ProblemCode } from '@minomarkt/shared/problems';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';

import { cartProblemText } from '~/components/problem-text/cart';
import { orderingOffText } from '~/components/problem-text/checkout';
import type { ShopWords } from '~/components/problem-text/shop-words';
import type { Translator } from '~/lib/i18n/translator';

export const AfterPress = {
    LookAgain: 'look_again',
    Stay: 'stay',
    ToCart: 'to_cart',
} as const;

export type AfterPress = (typeof AfterPress)[keyof typeof AfterPress];

export type PressAnswer =
    | { readonly after: typeof AfterPress.LookAgain }
    | {
          readonly after: typeof AfterPress.Stay;
          readonly isUnknown: boolean;
          readonly text: string;
      }
    | { readonly after: typeof AfterPress.ToCart };

export const LOOK_AGAIN: PressAnswer = { after: AfterPress.LookAgain };

function stay(text: string, isUnknown = false): PressAnswer {
    return { after: AfterPress.Stay, isUnknown, text };
}

export function afterRefusal(
    problem: ShopProblem,
    t: Translator<'order'>,
    words: ShopWords,
): PressAnswer {
    const fault = words.faults('general');
    switch (problem.code) {
        case ProblemCode.Busy: {
            return stay(fault, true);
        }
        case ProblemCode.OrderingOff: {
            return stay(orderingOffText(problem.values.reopensAt, words));
        }
        case ProblemCode.PaymentUnanswered: {
            return stay(t('press.bankChecks'));
        }
        case ProblemCode.TooManyAttempts: {
            return stay(cartProblemText(problem, words) ?? fault);
        }
        default: {
            return LOOK_AGAIN;
        }
    }
}
