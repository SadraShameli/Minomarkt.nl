import 'server-only';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import { AllergenConsent } from '@minomarkt/shared/shapes/own-dishes';

import { readSession } from '~/server/session';
import { readOwnAllergens } from '~/server/shop';

import { AllergenConsentCard } from '../preferences/allergen-consent';

export async function AllergenQuestion() {
    if ((await readSession()) === null) {
        return null;
    }
    const own = await readOwnAllergens();

    return isProblem(own) || own.consent !== AllergenConsent.ToAsk ? null : (
        <AllergenConsentCard allergens={own.allergens} />
    );
}
