import { ProblemCode } from '@minomarkt/shared/problems';
import type { Refusal } from '@minomarkt/shared/shapes/answers';

import { MessageType, showMessage } from '~/components/messages';
import {
    type AccountMoment,
    accountProblemText,
} from '~/components/problem-text/account';
import { GENERAL_FAULT } from '~/components/problem-text/general';

const OTHER_CUSTOMER =
    'Je bent intussen met een ander account ingelogd. Er is niets opgeslagen.';

export function showFault(text: string): void {
    showMessage({ kind: MessageType.Error, text });
}

export function followRefusal(problem: Refusal, moment?: AccountMoment): void {
    switch (problem.code) {
        case ProblemCode.NotAllowed: {
            window.location.reload();
            break;
        }
        case ProblemCode.ChangedMeanwhile: {
            showFault(OTHER_CUSTOMER);
            break;
        }
        default: {
            const text = moment && accountProblemText(problem, moment);
            showFault(text ?? GENERAL_FAULT);
        }
    }
}
