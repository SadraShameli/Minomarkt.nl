'use client';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Id } from '@minomarkt/shared/shapes/basics';
import type { GoogleStartInput } from '@minomarkt/shared/shapes/sign-in';

import { AccountMoment } from '~/components/problem-text/account';
import { showFault, useRefusal } from '~/features/account/details/use-refusal';
import { answerInTime } from '~/lib/answer-in-time';
import { openOutside } from '~/lib/i18n/open-address';

import { submitGoogleStart } from './actions';

export function useGoogle(
    owner: Id | null,
): (start: GoogleStartInput) => Promise<void> {
    const followRefusal = useRefusal();

    return async (start) => {
        const answer = await answerInTime(() =>
            submitGoogleStart(start, owner),
        );
        if (typeof answer === 'string') {
            showFault(answer);
        } else if (isProblem(answer)) {
            followRefusal(answer, AccountMoment.Google);
        } else {
            openOutside(answer.address);
        }
    };
}
