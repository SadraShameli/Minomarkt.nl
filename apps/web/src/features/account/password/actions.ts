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
import { askPasswordLink, setPassword } from '~/server/shop';

export async function submitPasswordLink(
    entry: PasswordLinkInput,
): Promise<Received | Refusal> {
    const input = PasswordLinkInput.safeParse(entry);
    if (!input.success) {
        return { code: ProblemCode.InvalidEmail, values: {} };
    }
    await clearLinkCode();
    return askPasswordLink(input.data);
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
