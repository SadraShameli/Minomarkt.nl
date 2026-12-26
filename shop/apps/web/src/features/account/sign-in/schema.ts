import { LONGEST_EMAIL } from '@minomarkt/shared/shapes/basics';
import * as z from 'zod';

const NO_EMAIL = 'E-mailadres is een verplicht veld.';
const NO_PASSWORD = 'Wachtwoord is een verplicht veld.';

export const EmailField = z
    .string({ error: NO_EMAIL })
    .trim()
    .min(1, { abort: true, error: NO_EMAIL })
    .max(LONGEST_EMAIL, {
        abort: true,
        error: `Dit e-mailadres is te lang. Gebruik een adres van maximaal ${LONGEST_EMAIL} tekens.`,
    })
    .pipe(z.email({ error: 'Vul een geldig e-mailadres in.' }));

export const LinkEntry = z.object({
    email: EmailField,
    password: z.string(),
    staySignedIn: z.boolean(),
});

export const PasswordEntry = LinkEntry.extend({
    password: z.string().min(1, { error: NO_PASSWORD }),
});

export type SignInEntry = z.infer<typeof LinkEntry>;
