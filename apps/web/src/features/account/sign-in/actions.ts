'use server';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import type { Received } from '@minomarkt/shared/shapes/basics';
import {
    PasswordSignInInput,
    SignInLinkInput,
} from '@minomarkt/shared/shapes/sign-in';

import { startSession } from '~/features/account/server/start-session';
import { HumanAction } from '~/lib/human-action';
import { checkHuman, HumanState } from '~/server/human-check';
import { askSignInLink, signInWithPassword } from '~/server/shop';

const NOT_VERIFIED = { code: ProblemCode.NotVerified, values: {} } as const;

export async function submitSignInLink(
    entry: SignInLinkInput,
    token: string | null,
): Promise<Received | Refusal> {
    const input = SignInLinkInput.safeParse(entry);
    if (!input.success) {
        return { code: ProblemCode.InvalidEmail, values: {} };
    }
    const state = await checkHuman(token, HumanAction.SignIn);
    return state === HumanState.Refused
        ? NOT_VERIFIED
        : askSignInLink(input.data);
}

export async function submitPassword(
    entry: PasswordSignInInput,
    token: string | null,
): Promise<Received | Refusal> {
    const input = PasswordSignInInput.safeParse(entry);
    if (!input.success) {
        return { code: ProblemCode.SignInFailed, values: {} };
    }
    const state = await checkHuman(token, HumanAction.SignIn);
    if (state === HumanState.Refused) {
        return NOT_VERIFIED;
    }
    const answer = await signInWithPassword(input.data);
    if (isProblem(answer)) {
        return answer;
    }
    await startSession(answer);
    return { received: true };
}
