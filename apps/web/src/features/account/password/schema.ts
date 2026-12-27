import { ProblemCode } from '@minomarkt/shared/problems';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import * as z from 'zod';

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
        z.string().min(1, {
            abort: true,
            error: t('errors.required', { field }),
        });

    return z
        .object({
            password: required(t('newPassword.choose.password')).refine(
                (password) => password.trim().length >= LEAST_LETTERS,
                { error: t('errors.tooShort', { minimum: LEAST_LETTERS }) },
            ),
            repeated: required(t('newPassword.choose.repeated')),
        })
        .refine(({ password, repeated }) => password === repeated, {
            error: t('errors.passwordsDiffer'),
            path: ['repeated'],
            when: ({ value }) =>
                z
                    .object({
                        password: z.string(),
                        repeated: z.string().min(1),
                    })
                    .safeParse(value).success,
        });
}
export type NewPasswordEntry = z.infer<ReturnType<typeof newPasswordEntry>>;
