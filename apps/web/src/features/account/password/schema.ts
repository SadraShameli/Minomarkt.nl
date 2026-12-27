import { ProblemCode } from '@minomarkt/shared/problems';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import * as z from 'zod';

import {
    AccountMoment,
    accountProblemText,
} from '~/components/problem-text/account';
import { GENERAL_FAULT } from '~/components/problem-text/general';
import { EmailField } from '~/features/account/sign-in/schema';

export const LINK_SENT =
    'We hebben je een e-mail gestuurd met een link om je wachtwoord te kiezen.';

export const LINK_SENT_BEFORE =
    'We hebben je net al een link gestuurd. Wacht even voordat je een nieuwe aanvraagt.';

export const PASSWORD_CHANGED = 'Je wachtwoord is gewijzigd.';

export const LEAST_LETTERS = 8;

export const AskPasswordEntry = z.object({ email: EmailField });
export type AskPasswordEntry = z.infer<typeof AskPasswordEntry>;

export function askFault(problem: Refusal): string {
    return problem.code === ProblemCode.InvalidEmail
        ? 'Vul een geldig e-mailadres in.'
        : (accountProblemText(problem, AccountMoment.SetPassword) ??
              GENERAL_FAULT);
}

function requiredPassword(label: string) {
    return z.string().min(1, {
        abort: true,
        error: `${label} is een verplicht veld.`,
    });
}

const NewPassword = requiredPassword('Nieuw wachtwoord').refine(
    (password) => password.trim().length >= LEAST_LETTERS,
    { error: `Gebruik minimaal ${LEAST_LETTERS} tekens.` },
);

export const NewPasswordEntry = z
    .object({
        password: NewPassword,
        repeated: requiredPassword('Bevestig nieuw wachtwoord'),
    })
    .refine(({ password, repeated }) => password === repeated, {
        error: 'Wachtwoorden komen niet overeen.',
        path: ['repeated'],
        when: ({ value }) =>
            z
                .object({
                    password: z.string(),
                    repeated: z.string().min(1),
                })
                .safeParse(value).success,
    });
export type NewPasswordEntry = z.infer<typeof NewPasswordEntry>;
