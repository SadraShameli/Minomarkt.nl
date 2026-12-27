'use server';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import {
    AllergenConsent,
    type SaveAllergensInput,
} from '@minomarkt/shared/shapes/own-dishes';

import { goWithMessages } from '~/components/messages/pass-messages';
import type { PassedMessage } from '~/components/messages/passed-message';
import {
    doneMessage,
    faultMessage,
} from '~/features/account/frame/refusal-message';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { submitAllergens } from '~/features/dish/allergen-action';
import {
    CONSENT_MISSING,
    CONSENT_NOTE,
    CONSENT_QUESTION,
    SAVED,
    WITHDRAWN,
} from '~/features/dish/allergen-texts';
import { readOwnAllergens } from '~/server/shop';

const PREFERENCES = accountAddress(AccountSection.Preferences);

async function save(
    wish: SaveAllergensInput,
    doneText: string,
): Promise<PassedMessage[]> {
    const answer = await submitAllergens(wish);
    if (!isProblem(answer)) {
        return [doneMessage(doneText)];
    }
    return answer.code === ProblemCode.NotAllowed ? [] : [faultMessage()];
}

export async function answerAllergensWithoutScripts(
    wish: SaveAllergensInput,
    doneText: string,
): Promise<void> {
    await goWithMessages(
        accountAddress(AccountSection.Overview),
        await save(wish, doneText),
    );
}

export async function withdrawAllergensWithoutScripts(): Promise<void> {
    await goWithMessages(
        PREFERENCES,
        await save({ consent: false }, WITHDRAWN),
    );
}

async function hasConsent(data: FormData): Promise<boolean> {
    if (data.has('consent')) {
        return true;
    }
    const own = await readOwnAllergens();
    return !isProblem(own) && own.consent === AllergenConsent.Given;
}

export async function saveAllergensWithoutScripts(
    data: FormData,
): Promise<void> {
    await goWithMessages(
        PREFERENCES,
        (await hasConsent(data))
            ? await save(
                  {
                      allergenIds: data
                          .getAll('allergen')
                          .filter((id) => typeof id === 'string'),
                      consent: true,
                      consentText: `${CONSENT_QUESTION} ${CONSENT_NOTE}`,
                  },
                  SAVED,
              )
            : [faultMessage(CONSENT_MISSING)],
    );
}
