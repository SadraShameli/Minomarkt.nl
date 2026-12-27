'use server';

import { ProblemCode } from '@minomarkt/shared/problems';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import * as z from 'zod';

import { openPage } from '~/server/page-password';

const LONGEST_ADDRESS = 300;
const LONGEST_PASSWORD = 255;

const Given = z.object({
    address: z.string().startsWith('/').max(LONGEST_ADDRESS),
    password: z.string().trim().min(1).max(LONGEST_PASSWORD),
});

export interface PasswordAnswer {
    readonly problem: ShopProblem | null;
    readonly refusals: number;
}

export async function openPageWithPassword(
    { refusals }: PasswordAnswer,
    form: FormData,
): Promise<PasswordAnswer> {
    const given = Given.safeParse(Object.fromEntries(form));
    const problem = given.success
        ? await openPage(given.data.address, given.data.password)
        : { code: ProblemCode.WrongPassword, values: {} };
    return { problem, refusals: problem === null ? 0 : refusals + 1 };
}
