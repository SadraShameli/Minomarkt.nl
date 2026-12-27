import type { Account } from '@minomarkt/shared/shapes/account';
import * as z from 'zod/mini';

export const Preferences = z.object({
    newsletter: z.boolean(),
    pickupTime: z.nullable(z.iso.time({ precision: -1 })),
    reminder: z.boolean(),
    reviewRequest: z.boolean(),
});
export type Preferences = z.infer<typeof Preferences>;

export const PreferencesDraft = z.partial(Preferences);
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
