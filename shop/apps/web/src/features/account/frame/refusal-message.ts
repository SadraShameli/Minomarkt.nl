import { ProblemCode } from '@minomarkt/shared/problems';
import type { Refusal } from '@minomarkt/shared/shapes/answers';

import type { PassedMessage } from '~/components/messages/passed-message';
import {
    type AccountMoment,
    accountProblemText,
} from '~/components/problem-text/account';
import { GENERAL_FAULT } from '~/components/problem-text/general';
import { OTHER_CUSTOMER } from '~/features/account/addresses/answers';

export function faultMessage(text: string = GENERAL_FAULT): PassedMessage {
    return { kind: 'error', text };
}

export function doneMessage(text: string): PassedMessage {
    return { kind: 'success', text };
}

export function refusalMessages(
    problem: Refusal,
    moment: AccountMoment,
): PassedMessage[] {
    switch (problem.code) {
        case ProblemCode.NotAllowed: {
            return [];
        }
        case ProblemCode.ChangedMeanwhile: {
            return [faultMessage(OTHER_CUSTOMER)];
        }
        default: {
            return [
                faultMessage(accountProblemText(problem, moment) ?? undefined),
            ];
        }
    }
}
