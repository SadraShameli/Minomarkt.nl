import { LONGEST_EMAIL } from '@minomarkt/shared/shapes/basics';
import * as z from 'zod';

import type { Translator } from '~/lib/i18n/translator';

export type SignInWords = Translator<'signIn'>;

export interface SignInTexts {
    readonly common: Translator<'common'>;
    readonly signIn: SignInWords;
}

export function emailField({ common, signIn }: SignInTexts) {
    const missing = signIn('errors.required', { field: common('email') });
    return z
        .string({ error: missing })
        .trim()
        .min(1, { abort: true, error: missing })
        .max(LONGEST_EMAIL, {
            abort: true,
            error: signIn('errors.emailTooLong', { maximum: LONGEST_EMAIL }),
        })
        .pipe(z.email({ error: common('invalidEmail') }));
}

export function linkEntry(texts: SignInTexts) {
    return z.object({
        email: emailField(texts),
        password: z.string(),
        staySignedIn: z.boolean(),
    });
}

export function passwordEntry(texts: SignInTexts) {
    return linkEntry(texts).extend({
        password: z.string().min(1, {
            error: texts.signIn('errors.required', {
                field: texts.signIn('card.password'),
            }),
        }),
    });
}

export type SignInEntry = z.infer<ReturnType<typeof linkEntry>>;
