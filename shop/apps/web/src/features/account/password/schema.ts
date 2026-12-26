import * as z from 'zod';

import { EmailField } from '../sign-in/schema';

export const LEAST_LETTERS = 8;

export const AskPasswordEntry = z.object({ email: EmailField });
export type AskPasswordEntry = z.infer<typeof AskPasswordEntry>;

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
