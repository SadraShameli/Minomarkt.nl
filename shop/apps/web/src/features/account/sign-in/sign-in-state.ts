import { ProblemCode } from '@minomarkt/shared/problems';
import type { Refusal } from '@minomarkt/shared/shapes/answers';

import {
    AccountMoment,
    accountProblemText,
} from '~/components/problem-text/account';
import { GENERAL_FAULT } from '~/components/problem-text/general';

export const WAY_FIELD = 'way';

export const SignInWay = {
    Link: 'link',
    Password: 'password',
    ShowLink: 'show-link',
    ShowPassword: 'show-password',
} as const;

const NO_LINK_TODAY: readonly ProblemCode[] = [
    ProblemCode.MailLimit,
    ProblemCode.MessageOff,
];

export interface SignInFault {
    readonly field: 'email' | 'password';
    readonly text: string;
}

export interface SignInState {
    readonly email: string;
    readonly fault: SignInFault | null;
    readonly isPasswordShown: boolean;
    readonly isSent: boolean;
}

export const NOTHING_SENT: SignInState = {
    email: '',
    fault: null,
    isPasswordShown: false,
    isSent: false,
};

export function signInFault(problem: Refusal): SignInFault {
    return {
        field:
            problem.code === ProblemCode.SignInFailed ? 'password' : 'email',
        text:
            accountProblemText(problem, AccountMoment.SignIn) ??
            (problem.code === ProblemCode.InvalidEmail
                ? 'Vul een geldig e-mailadres in.'
                : GENERAL_FAULT),
    };
}

export function needsPassword({ code }: Refusal): boolean {
    return NO_LINK_TODAY.includes(code);
}
