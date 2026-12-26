import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';
import type { CartView } from '@minomarkt/shared/shapes/cart';

import { cartProblemText } from '~/components/problem-text/cart';
import { orderingOffText } from '~/components/problem-text/checkout';
import { GENERAL_FAULT } from '~/components/problem-text/general';
import type { AgainMessage } from '~/features/order-again/result-messages';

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
    | {
          readonly after: typeof AfterPress.ToCart;
          readonly messages: readonly AgainMessage[];
      };

const BANK_CHECKS =
    'Je betaling wordt nog gecontroleerd. Wacht even, of annuleer eerst.';
const POINTS_CHANGED =
    'Je Mino Punten-saldo is gewijzigd. Controleer je korting.';

export const LOOK_AGAIN: PressAnswer = { after: AfterPress.LookAgain };

function stay(text: string, isUnknown = false): PressAnswer {
    return { after: AfterPress.Stay, isUnknown, text };
}

export function afterRefusal(problem: ShopProblem): PressAnswer {
    switch (problem.code) {
        case ProblemCode.Busy:
            return stay(GENERAL_FAULT, true);
        case ProblemCode.OrderingOff:
            return stay(orderingOffText(problem.values.reopensAt));
        case ProblemCode.PaymentUnanswered:
            return stay(BANK_CHECKS);
        case ProblemCode.TooManyAttempts:
            return stay(cartProblemText(problem) ?? GENERAL_FAULT);
        default:
            return LOOK_AGAIN;
    }
}

export function afterReopening(
    { changes, points }: Pick<CartView, 'changes' | 'points'>,
    pointsBefore: number,
): PressAnswer {
    const texts = [
        ...changes.map(
            ({ name, problem }) =>
                cartProblemText(problem) ??
                `${name} is niet meer beschikbaar.`,
        ),
        ...((points?.spent ?? 0) < pointsBefore ? [POINTS_CHANGED] : []),
    ];
    return {
        after: AfterPress.ToCart,
        messages: [...new Set(texts)].map((text) => ({ kind: 'info', text })),
    };
}
