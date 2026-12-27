'use client';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { GoogleStartInput } from '@minomarkt/shared/shapes/sign-in';

import { AccountMoment } from '~/components/problem-text/account';
import {
    showFault,
    useRefusal,
} from '~/features/account/details/use-refusal';
import { answerInTime } from '~/lib/answer-in-time';

import { submitGoogleStart } from './actions';

export function useGoogle(): (start: GoogleStartInput) => Promise<void> {
    const followRefusal = useRefusal();

    return async (start) => {
        const answer = await answerInTime(() => submitGoogleStart(start));
        if (typeof answer === 'string') {
            showFault(answer);
        } else if (isProblem(answer)) {
            followRefusal(answer, AccountMoment.Google);
        } else {
            window.location.assign(answer.address);
        }
    };
}
