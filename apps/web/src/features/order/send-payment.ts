import { ProblemCode } from '@minomarkt/shared/problems';
import { WayToPay } from '@minomarkt/shared/values/order';

import { cartProblemText } from '~/components/problem-text/cart';
import { checkoutProblemTexts } from '~/components/problem-text/checkout';
import type { ShopWords } from '~/components/problem-text/shop-words';
import { askForOrder } from '~/features/checkout/place-order';
import type { Translator } from '~/lib/i18n/translator';

import type { PaymentAnswer, SentPayment } from './actions';
import type { ChosenWay } from './pay/ways-to-pay';

export const AfterPaying = {
    GoOn: 'go_on',
    LookAgain: 'look_again',
    Stay: 'stay',
} as const;

export type AfterPaying = (typeof AfterPaying)[keyof typeof AfterPaying];

export type PaymentResult =
    | { readonly after: typeof AfterPaying.GoOn; readonly next: string }
    | { readonly after: typeof AfterPaying.LookAgain }
    | {
          readonly after: typeof AfterPaying.Stay;
          readonly mayHavePaid: boolean;
          readonly text: string;
      };

export async function sendPayment(
    submit: (sent: SentPayment) => Promise<PaymentAnswer>,
    sent: Omit<SentPayment, 'method'>,
    { method, way }: ChosenWay,
    t: Translator<'order'>,
    words: ShopWords,
): Promise<PaymentResult> {
    const fault = words.faults('general');
    const answer = await askForOrder(submit, { ...sent, method });
    if (answer === null) {
        return {
            after: AfterPaying.Stay,
            mayHavePaid: true,
            text: way === WayToPay.Online ? t('pay.unsure') : fault,
        };
    }
    if ('next' in answer) {
        return { after: AfterPaying.GoOn, next: answer.next };
    }
    const { problem } = answer;
    switch (problem.code) {
        case ProblemCode.PaymentNotPossible: {
            return {
                after: AfterPaying.Stay,
                mayHavePaid: false,
                text: checkoutProblemTexts(problem, words)?.[0]?.text ?? fault,
            };
        }
        case ProblemCode.TooManyAttempts: {
            return {
                after: AfterPaying.Stay,
                mayHavePaid: false,
                text: cartProblemText(problem, words) ?? fault,
            };
        }
        default: {
            return { after: AfterPaying.LookAgain };
        }
    }
}
