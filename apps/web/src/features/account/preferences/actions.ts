'use server';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import { Id } from '@minomarkt/shared/shapes/basics';
import type { NewsletterChange } from '@minomarkt/shared/values/people';
import * as z from 'zod';

import { readAccountOf } from '~/features/account/server/own';
import { saveMessages, savePickupTime } from '~/server/shop';

import { type Preferences, PreferencesDraft, preferencesOf } from './schema';

const SentPreferences = z.object({ changes: PreferencesDraft, owner: Id });

export interface SavedPreferences {
    readonly newsletterChange: NewsletterChange | null;
    readonly saved: Preferences;
}

export async function submitPreferences(
    sent: z.infer<typeof SentPreferences>,
): Promise<Refusal | SavedPreferences> {
    const parsed = SentPreferences.safeParse(sent);
    if (!parsed.success) {
        return { code: ProblemCode.DetailsMissing, values: { fields: [] } };
    }
    const { changes, owner } = parsed.data;
    const account = await readAccountOf(owner);
    if (isProblem(account)) {
        return account;
    }
    const { pickupTime, ...messages } = changes;
    let saved = preferencesOf(account);
    if (pickupTime !== undefined) {
        const answer = await savePickupTime({ time: pickupTime });
        if (isProblem(answer)) {
            return answer;
        }
        saved = { ...saved, pickupTime: answer.time };
    }
    if (Object.keys(messages).length === 0) {
        return { newsletterChange: null, saved };
    }
    const answer = await saveMessages({ ...account.messages, ...messages });
    return isProblem(answer)
        ? answer
        : {
              newsletterChange: answer.newsletterChange,
              saved: { ...saved, ...answer.messages },
          };
}
