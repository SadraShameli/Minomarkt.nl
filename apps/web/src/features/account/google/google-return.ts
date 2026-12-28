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

const REFUSED = 'mislukt';

const REFUSALS = [
    { code: ProblemCode.AddressInUse, word: 'adres-bezet' },
    { code: ProblemCode.GoogleInUse, word: 'google-bezet' },
    { code: ProblemCode.GoogleUnconfirmed, word: 'niet-bevestigd' },
    { code: ProblemCode.SignInFailed, word: REFUSED },
    { code: ProblemCode.TooManyAttempts, word: 'te-vaak' },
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
        REFUSALS.find((refusal) => refusal.code === code)?.word ?? REFUSED,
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
    const code =
        REFUSALS.find(({ word }) => word === answer)?.code ??
        ProblemCode.SignInFailed;
    if (code === ProblemCode.TooManyAttempts) {
        return { kind: 'error', text: t('askLater') };
    }
    return {
        kind: 'error',
        text:
            accountProblemText(t, { code, values: {} }, AccountMoment.Google) ??
            t('askLater'),
    };
}
