'use server';

import { ProblemCode } from '@minomarkt/shared/problems';
import {
    isProblem,
    type Received,
    type Refusal,
} from '@minomarkt/shared/shapes/answers';
import {
    PasswordSignInInput,
    SignInLinkInput,
} from '@minomarkt/shared/shapes/sign-in';

import { askSignInLink, signInWithPassword } from '~/server/shop';

import { startSession } from '~/features/account/server/start-session';

export async function submitSignInLink(
    entry: SignInLinkInput,
): Promise<Received | Refusal> {
    const input = SignInLinkInput.safeParse(entry);
    return input.success
        ? askSignInLink(input.data)
        : { code: ProblemCode.InvalidEmail, values: {} };
}

export async function submitPassword(
    entry: PasswordSignInInput,
): Promise<Received | Refusal> {
    const input = PasswordSignInInput.safeParse(entry);
    if (!input.success) {
        return { code: ProblemCode.SignInFailed, values: {} };
    }
    const answer = await signInWithPassword(input.data);
    if (isProblem(answer)) {
        return answer;
    }
    await startSession(answer);
    return { received: true };
}
