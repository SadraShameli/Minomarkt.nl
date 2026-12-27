'use server';

import { ProblemCode } from '@minomarkt/shared/problems';
import type { NewsletterChange } from '@minomarkt/shared/shapes/account';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';

import { readAccount, saveMessages, savePickupTime } from '~/server/shop';

import { AddressResult } from '~/features/account/addresses/answers';
import { type Preferences, preferencesOf, SentPreferences } from './schema';

export type PreferencesAnswer =
    | {
          readonly newsletterChange: NewsletterChange | null;
          readonly result: typeof AddressResult.Done;
          readonly saved: Preferences;
      }
    | {
          readonly result:
              | typeof AddressResult.OtherCustomer
              | typeof AddressResult.Refused
              | typeof AddressResult.SignedOut;
      };

function answerOfRefusal({ code }: Refusal): PreferencesAnswer {
    return {
        result:
            code === ProblemCode.NotAllowed
                ? AddressResult.SignedOut
                : AddressResult.Refused,
    };
}

export async function submitPreferences(
    sent: SentPreferences,
): Promise<PreferencesAnswer> {
    const parsed = SentPreferences.safeParse(sent);
    if (!parsed.success) {
        return { result: AddressResult.Refused };
    }
    const account = await readAccount();
    if (isProblem(account)) {
        return answerOfRefusal(account);
    }
    const { changes, owner } = parsed.data;
    if (account.customerId !== owner) {
        return { result: AddressResult.OtherCustomer };
    }
    const { pickupTime, ...messages } = changes;
    let saved = preferencesOf(account);
    if (pickupTime !== undefined) {
        const answer = await savePickupTime({ time: pickupTime });
        if (isProblem(answer)) {
            return answerOfRefusal(answer);
        }
        saved = { ...saved, pickupTime: answer.time };
    }
    if (Object.keys(messages).length === 0) {
        return { newsletterChange: null, result: AddressResult.Done, saved };
    }
    const answer = await saveMessages({ ...account.messages, ...messages });
    return isProblem(answer)
        ? answerOfRefusal(answer)
        : {
              newsletterChange: answer.newsletterChange,
              result: AddressResult.Done,
              saved: { ...saved, ...answer.messages },
          };
}
