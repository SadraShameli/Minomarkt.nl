'use server';

import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';
import { CodeInput, type Received } from '@minomarkt/shared/shapes/answers';

import { confirmMailbox } from '~/server/shop';

export type MailboxAnswer = Received | ShopProblem;

export async function confirmShopMailbox(
    _previous: MailboxAnswer | null,
    form: FormData,
): Promise<MailboxAnswer> {
    const input = CodeInput.safeParse({ code: form.get('code') });
    return input.success
        ? confirmMailbox(input.data)
        : { code: ProblemCode.LinkUnknown, values: {} };
}
