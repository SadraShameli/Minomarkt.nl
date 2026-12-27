import * as z from 'zod';

import { Digits, KeyText, orEmpty } from './fields.ts';

export const NewsletterProvider = {
    Brevo: 'brevo',
} as const;

export type NewsletterProvider =
    (typeof NewsletterProvider)[keyof typeof NewsletterProvider];

export const NewsletterSettings = z.object({
    enabled: z.boolean().default(true),
    provider: z.enum(NewsletterProvider).default(NewsletterProvider.Brevo),
    brevoListId: orEmpty(Digits),
    brevoTemplateId: orEmpty(Digits),
});

export type NewsletterSettings = z.infer<typeof NewsletterSettings>;

export const NewsletterKeys = z.object({
    brevoKey: KeyText,
    webhookSecret: KeyText,
});
