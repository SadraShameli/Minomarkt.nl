'use server';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import type { Received } from '@minomarkt/shared/shapes/basics';
import {
    PasswordLinkInput,
    SetPasswordInput,
} from '@minomarkt/shared/shapes/sign-in';

import {
    clearLinkCode,
    readLinkCode,
} from '~/features/account/link/link-cookie';
import { enterSession } from '~/features/account/server/start-session';
import { HumanAction } from '~/lib/human-action';
import { checkHuman, HumanState } from '~/server/human-check';
import { askPasswordLink, readAccount, setPassword } from '~/server/shop';

export async function submitPasswordLink(
    entry: PasswordLinkInput,
    token: string | null,
): Promise<Received | Refusal> {
    const input = PasswordLinkInput.safeParse(entry);
    if (!input.success) {
        return { code: ProblemCode.InvalidEmail, values: {} };
    }
    const state = await checkHuman(token, HumanAction.PasswordLink);
    if (state === HumanState.Refused) {
        return { code: ProblemCode.NotVerified, values: {} };
    }
    await clearLinkCode();
    return askPasswordLink(input.data);
}

export async function submitOwnPasswordLink(): Promise<Received | Refusal> {
    const account = await readAccount();
    if (isProblem(account)) {
        return account;
    }
    await clearLinkCode();
    return askPasswordLink({ email: account.email });
}

export async function submitNewPassword(
    password: string,
): Promise<Received | Refusal> {
    const input = SetPasswordInput.safeParse({
        code: await readLinkCode(),
        password,
    });
    if (!input.success) {
        return { code: ProblemCode.LinkUnknown, values: {} };
    }
    const answer = await setPassword(input.data);
    if (isProblem(answer)) {
        return answer;
    }
    await clearLinkCode();
    await enterSession(answer);
    return { received: true };
}
