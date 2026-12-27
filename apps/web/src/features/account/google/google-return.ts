import { ProblemCode } from '@minomarkt/shared/problems';
import type { GoogleStartInput } from '@minomarkt/shared/shapes/sign-in';
import { GooglePurpose } from '@minomarkt/shared/values/people';

import {
    AccountMoment,
    type AccountProblems,
    accountProblemText,
} from '~/components/problem-text/account';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';

export const GOOGLE_PARAMETER = 'google';

const CONNECTED = 'gekoppeld';

const TOLD_CODES = [
    ProblemCode.AddressInUse,
    ProblemCode.GoogleInUse,
    ProblemCode.GoogleUnconfirmed,
    ProblemCode.SignInFailed,
] as const;

interface GoogleReturn {
    readonly kind: 'error' | 'success';
    readonly text: string;
}

function withAnswer(address: string, answer: string): string {
    const parameter = new URLSearchParams({ [GOOGLE_PARAMETER]: answer });
    return `${address}${address.includes('?') ? '&' : '?'}${parameter}`;
}

export function connectedAddress(): string {
    return withAnswer(accountAddress(AccountSection.Details), CONNECTED);
}

export function refusedAddress(
    code: ProblemCode,
    start: GoogleStartInput | null,
): string {
    return withAnswer(
        start?.purpose === GooglePurpose.Connect
            ? accountAddress(AccountSection.Details)
            : accountAddress(AccountSection.Overview, start?.returnTo),
        code,
    );
}

export function readGoogleReturn(
    t: AccountProblems,
    answer: string,
    connected: string,
): GoogleReturn {
    if (answer === CONNECTED) {
        return { kind: 'success', text: connected };
    }
    if (answer === ProblemCode.TooManyAttempts) {
        return { kind: 'error', text: t('askLater') };
    }
    const code =
        TOLD_CODES.find((known) => known === answer) ??
        ProblemCode.SignInFailed;
    return {
        kind: 'error',
        text:
            accountProblemText(
                t,
                { code, values: {} },
                AccountMoment.Google,
            ) ?? t('askLater'),
    };
}
