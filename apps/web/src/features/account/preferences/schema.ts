import type { Account, MessageChoices } from '@minomarkt/shared/shapes/account';
import * as z from 'zod/mini';

const CHOICES = {
    newsletter: z.boolean(),
    reminder: z.boolean(),
    reviewRequest: z.boolean(),
} satisfies Record<keyof MessageChoices, z.ZodMiniBoolean<boolean>>;

export const Preferences = z.object({
    ...CHOICES,
    pickupTime: z.nullable(z.iso.time({ precision: -1 })),
});
export type Preferences = z.infer<typeof Preferences>;

export const PreferencesDraft = z.exactPartial(Preferences);
export type PreferencesDraft = z.infer<typeof PreferencesDraft>;

export function preferencesOf({
    messages,
    pickupTime,
}: Pick<Account, 'messages' | 'pickupTime'>): Preferences {
    return { ...messages, pickupTime };
}

export function changesBetween(
    stored: Preferences,
    chosen: Preferences,
): PreferencesDraft {
    return PreferencesDraft.parse(
        Object.fromEntries(
            z
                .keyof(Preferences)
                .options.filter((name) => stored[name] !== chosen[name])
                .map((name) => [name, chosen[name]]),
        ),
    );
}
