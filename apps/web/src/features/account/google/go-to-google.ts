import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { GoogleStartInput } from '@minomarkt/shared/shapes/sign-in';

import { AccountMoment } from '~/components/problem-text/account';
import {
    followRefusal,
    showFault,
} from '~/features/account/details/follow-refusal';
import { answerInTime } from '~/lib/answer-in-time';

import { submitGoogleStart } from './actions';

export async function goToGoogle(start: GoogleStartInput): Promise<void> {
    const answer = await answerInTime(() => submitGoogleStart(start));
    if (typeof answer === 'string') {
        showFault(answer);
    } else if (isProblem(answer)) {
        followRefusal(answer, AccountMoment.Google);
    } else {
        window.location.assign(answer.address);
    }
}
