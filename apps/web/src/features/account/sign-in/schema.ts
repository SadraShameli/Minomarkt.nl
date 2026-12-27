import { LONGEST_EMAIL } from '@minomarkt/shared/values/lengths';
import * as z from 'zod/mini';

import type { Translator } from '~/lib/i18n/translator';

export type SignInWords = Translator<'signIn'>;

export interface SignInTexts {
    readonly common: Translator<'common'>;
    readonly signIn: SignInWords;
}

export function emailField({ common, signIn }: SignInTexts) {
    const missing = signIn('errors.required', { field: common('email') });
    return z.pipe(
        z.string({ error: missing }).check(
            z.trim(),
            z.minLength(1, { abort: true, error: missing }),
            z.maxLength(LONGEST_EMAIL, {
                abort: true,
                error: signIn('errors.emailTooLong', {
                    maximum: LONGEST_EMAIL,
                }),
            }),
        ),
        z.email({ error: common('invalidEmail') }),
    );
}

export function linkEntry(texts: SignInTexts) {
    return z.object({
        email: emailField(texts),
        password: z.string(),
        staySignedIn: z.boolean(),
    });
}

export function passwordEntry(texts: SignInTexts) {
    return z.extend(linkEntry(texts), {
        password: z.string().check(
            z.minLength(
                1,
                texts.signIn('errors.required', {
                    field: texts.signIn('card.password'),
                }),
            ),
        ),
    });
}

export type SignInEntry = z.infer<ReturnType<typeof linkEntry>>;
