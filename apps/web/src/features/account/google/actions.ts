'use server';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import type { Id } from '@minomarkt/shared/shapes/basics';
import { GoogleStartInput } from '@minomarkt/shared/shapes/sign-in';
import { getLocale } from 'next-intl/server';

import { refusalForOther } from '~/features/account/server/own';
import { startGoogle } from '~/server/shop';

import { keepGoogleStart } from './state-cookie';

export async function submitGoogleStart(
    start: GoogleStartInput,
    owner: Id | null,
): Promise<Refusal | { readonly address: string }> {
    const input = GoogleStartInput.safeParse(start);
    if (!input.success) {
        return { code: ProblemCode.SignInFailed, values: {} };
    }
    const refusal = await refusalForOther(owner);
    if (refusal !== null) {
        return refusal;
    }
    const answer = await startGoogle(input.data);
    if (isProblem(answer)) {
        return answer;
    }
    await keepGoogleStart({
        ...input.data,
        language: await getLocale(),
        state: answer.state,
    });
    return { address: answer.address };
}
