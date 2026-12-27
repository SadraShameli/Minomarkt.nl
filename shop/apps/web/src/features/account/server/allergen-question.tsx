import 'server-only';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import { AllergenConsent } from '@minomarkt/shared/shapes/own-dishes';

import { readSession } from '~/server/session';

import { AllergenConsentCard } from '~/features/account/preferences/allergen-consent';
import { readAllergensOnce } from './own-allergens';

export async function AllergenQuestion() {
    if ((await readSession()) === null) {
        return null;
    }
    const own = await readAllergensOnce();

    return isProblem(own) || own.consent !== AllergenConsent.ToAsk ? null : (
        <AllergenConsentCard allergens={own.allergens} />
    );
}
