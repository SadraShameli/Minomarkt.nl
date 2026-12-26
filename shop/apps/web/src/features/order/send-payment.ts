import { ProblemCode } from '@minomarkt/shared/problems';
import { WayToPay } from '@minomarkt/shared/values/order';

import { cartProblemText } from '~/components/problem-text/cart';
import { checkoutProblemTexts } from '~/components/problem-text/checkout';
import { GENERAL_FAULT } from '~/components/problem-text/general';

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

const MOST_TRIES = 2;
const REST_BEFORE_ASKING_AGAIN_MS = 2000;

const NO_ANSWER_TEXTS: Readonly<Record<WayToPay, string>> = {
    [WayToPay.Cash]: GENERAL_FAULT,
    [WayToPay.Online]:
        'Er ging iets mis. Kijk eerst of er al geld is afgeschreven voordat je opnieuw betaalt.',
};

function rest(milliseconds: number): Promise<void> {
    return new Promise((resolve) => {
        setTimeout(resolve, milliseconds);
    });
}

async function askTwice(
    submit: (sent: SentPayment) => Promise<PaymentAnswer>,
    sent: SentPayment,
): Promise<PaymentAnswer> {
    for (let tries = 1; ; tries += 1) {
        const answer = await submit(sent).catch(() => null);
        const isKnown =
            answer !== null &&
            !(
                'problem' in answer &&
                answer.problem.code === ProblemCode.Busy
            );
        if (isKnown) {
            return answer;
        }
        if (tries === MOST_TRIES) {
            return null;
        }
        await rest(REST_BEFORE_ASKING_AGAIN_MS);
    }
}

export async function sendPayment(
    submit: (sent: SentPayment) => Promise<PaymentAnswer>,
    sent: Omit<SentPayment, 'method'>,
    { method, way }: ChosenWay,
): Promise<PaymentResult> {
    const answer = await askTwice(submit, { ...sent, method });
    if (answer === null) {
        return {
            after: AfterPaying.Stay,
            mayHavePaid: true,
            text: NO_ANSWER_TEXTS[way],
        };
    }
    if ('next' in answer) {
        return { after: AfterPaying.GoOn, next: answer.next };
    }
    const { problem } = answer;
    switch (problem.code) {
        case ProblemCode.PaymentNotPossible:
            return {
                after: AfterPaying.Stay,
                mayHavePaid: false,
                text:
                    checkoutProblemTexts(problem)?.[0]?.text ?? GENERAL_FAULT,
            };
        case ProblemCode.TooManyAttempts:
            return {
                after: AfterPaying.Stay,
                mayHavePaid: false,
                text: cartProblemText(problem) ?? GENERAL_FAULT,
            };
        default:
            return { after: AfterPaying.LookAgain };
    }
}
