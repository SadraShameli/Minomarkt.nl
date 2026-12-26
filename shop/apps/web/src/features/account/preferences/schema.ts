import {
    type Account,
    MessageChoices,
} from '@minomarkt/shared/shapes/account';
import { ClockTime, Id } from '@minomarkt/shared/shapes/basics';
import * as z from 'zod';

export const Preferences = MessageChoices.extend({
    pickupTime: ClockTime.nullable(),
});
export type Preferences = z.infer<typeof Preferences>;

export const PreferencesDraft = Preferences.partial();
export type PreferencesDraft = z.infer<typeof PreferencesDraft>;

export const SentPreferences = z.object({
    changes: PreferencesDraft,
    owner: Id,
});
export type SentPreferences = z.infer<typeof SentPreferences>;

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
            Preferences.keyof()
                .options.filter((name) => stored[name] !== chosen[name])
                .map((name) => [name, chosen[name]]),
        ),
    );
}
