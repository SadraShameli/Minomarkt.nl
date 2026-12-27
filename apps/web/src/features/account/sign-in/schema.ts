import { LONGEST_EMAIL } from '@minomarkt/shared/shapes/basics';
import * as z from 'zod';

import type { Translator } from '~/lib/i18n/translator';

export type SignInTexts = Translator<'signIn'>;

export function emailField(t: SignInTexts) {
    const missing = t('errors.required', { field: t('card.email') });
    return z
        .string({ error: missing })
        .trim()
        .min(1, { abort: true, error: missing })
        .max(LONGEST_EMAIL, {
            abort: true,
            error: t('errors.emailTooLong', { maximum: LONGEST_EMAIL }),
        })
        .pipe(z.email({ error: t('errors.invalidEmail') }));
}

export function linkEntry(t: SignInTexts) {
    return z.object({
        email: emailField(t),
        password: z.string(),
        staySignedIn: z.boolean(),
    });
}

export function passwordEntry(t: SignInTexts) {
    return linkEntry(t).extend({
        password: z.string().min(1, {
            error: t('errors.required', { field: t('card.password') }),
        }),
    });
}

export type SignInEntry = z.infer<ReturnType<typeof linkEntry>>;
