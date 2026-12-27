import { ProblemCode } from '@minomarkt/shared/problems';
import type { Refusal } from '@minomarkt/shared/shapes/answers';

import {
    AccountMoment,
    accountProblemText,
} from '~/components/problem-text/account';
import { GENERAL_FAULT } from '~/components/problem-text/general';

const NO_LINK_TODAY: ReadonlySet<ProblemCode> = new Set([
    ProblemCode.MailLimit,
    ProblemCode.MessageOff,
]);

interface SignInFault {
    readonly field: 'email' | 'password';
    readonly text: string;
}

export function signInFault(problem: Refusal): SignInFault {
    return {
        field: problem.code === ProblemCode.SignInFailed ? 'password' : 'email',
        text:
            accountProblemText(problem, AccountMoment.SignIn) ??
            (problem.code === ProblemCode.InvalidEmail
                ? 'Vul een geldig e-mailadres in.'
                : GENERAL_FAULT),
    };
}

export function needsPassword({ code }: Refusal): boolean {
    return NO_LINK_TODAY.has(code);
}
