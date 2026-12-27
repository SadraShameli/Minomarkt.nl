import 'server-only';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import { AllergenConsent } from '@minomarkt/shared/shapes/own-dishes';

import { PartMessages } from '~/components/part-messages';
import { AllergenConsentCard } from '~/features/account/preferences/allergen-consent';
import { readSession } from '~/server/session';

import { readAllergensOnce } from './own';

export async function AllergenQuestion() {
    if ((await readSession()) === null) {
        return null;
    }
    const own = await readAllergensOnce();

    return isProblem(own) || own.consent !== AllergenConsent.ToAsk ? null : (
        <PartMessages parts={['account']}>
            <AllergenConsentCard allergens={own.allergens} />
        </PartMessages>
    );
}
