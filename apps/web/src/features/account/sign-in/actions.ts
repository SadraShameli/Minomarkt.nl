'use server';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import type { Received } from '@minomarkt/shared/shapes/basics';
import {
    PasswordSignInInput,
    SignInLinkInput,
} from '@minomarkt/shared/shapes/sign-in';

import { startSession } from '~/features/account/server/start-session';
import { askSignInLink, signInWithPassword } from '~/server/shop';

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
