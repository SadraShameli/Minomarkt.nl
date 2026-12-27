import 'server-only';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import { AllergenConsent } from '@minomarkt/shared/values/people';

import { PartMessages } from '~/components/part-messages';
import { AllergenConsentCard } from '~/features/account/preferences/allergen-consent';

import { readAllergensOnce, readOwnAccount, whenSignedIn } from './own';

export async function AllergenQuestion() {
    const account = await whenSignedIn(readOwnAccount);
    if (isProblem(account)) {
        return null;
    }
    const own = await readAllergensOnce();

    return isProblem(own) || own.consent !== AllergenConsent.ToAsk ? null : (
        <PartMessages parts={['account']}>
            <AllergenConsentCard
                allergens={own.allergens}
                customerId={account.customerId}
            />
        </PartMessages>
    );
}
