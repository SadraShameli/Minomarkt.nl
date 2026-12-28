import * as z from 'zod';

import { Locale } from '../values/locale.ts';
import { Digits, KeyText, orEmpty } from './fields.ts';

const NewsletterProvider = {
    Brevo: 'brevo',
} as const;

type NewsletterProvider =
    (typeof NewsletterProvider)[keyof typeof NewsletterProvider];

export const NewsletterSettings = z.object({
    enabled: z.boolean().default(true),
    provider: z.enum(NewsletterProvider).default(NewsletterProvider.Brevo),
    brevoListId: orEmpty(Digits),
    brevoTemplateId: orEmpty(Digits),
    brevoTemplateIds: z.partialRecord(z.enum(Locale), Digits).default({}),
});

export type NewsletterSettings = z.infer<typeof NewsletterSettings>;

export const NewsletterKeys = z.object({
    brevoKey: KeyText,
    webhookSecret: KeyText,
});
