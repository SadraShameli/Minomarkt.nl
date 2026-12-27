import { ProblemCode } from '@minomarkt/shared/problems';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import * as z from 'zod/mini';

import {
    AccountMoment,
    type AccountProblems,
    accountProblemText,
} from '~/components/problem-text/account';
import {
    emailField,
    type SignInTexts,
    type SignInWords,
} from '~/features/account/sign-in/schema';

export const LEAST_LETTERS = 8;

export function askPasswordEntry(texts: SignInTexts) {
    return z.object({ email: emailField(texts) });
}
export type AskPasswordEntry = z.infer<ReturnType<typeof askPasswordEntry>>;

export function askFault(
    { common }: Pick<SignInTexts, 'common'>,
    problems: AccountProblems,
    problem: Refusal,
): string | null {
    return problem.code === ProblemCode.InvalidEmail
        ? common('invalidEmail')
        : accountProblemText(problems, problem, AccountMoment.SetPassword);
}

export function newPasswordEntry(t: SignInWords) {
    const required = (field: string) =>
        z.minLength(1, {
            abort: true,
            error: t('errors.required', { field }),
        });

    return z
        .object({
            password: z
                .string()
                .check(
                    required(t('newPassword.choose.password')),
                    z.refine(
                        (password) => password.trim().length >= LEAST_LETTERS,
                        t('errors.tooShort', { minimum: LEAST_LETTERS }),
                    ),
                ),
            repeated: z
                .string()
                .check(required(t('newPassword.choose.repeated'))),
        })
        .check(
            z.refine(({ password, repeated }) => password === repeated, {
                error: t('errors.passwordsDiffer'),
                path: ['repeated'],
                when: ({ value }) =>
                    z
                        .object({
                            password: z.string(),
                            repeated: z.string().check(z.minLength(1)),
                        })
                        .safeParse(value).success,
            }),
        );
}
export type NewPasswordEntry = z.infer<ReturnType<typeof newPasswordEntry>>;
