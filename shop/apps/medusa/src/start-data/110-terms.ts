import type { ExecArgs } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { ActorKind } from '@minomarkt/shared/values/people';

import { customers } from '../../../../infra/start-data/data/customers.ts';
import { terms } from '../../../../infra/start-data/data/terms.ts';
import { PEOPLE_MODULE } from '../modules/people';
import type { PeopleService } from '../modules/people/service';
import { saveTerm } from '../workflows/catalogue/save-term';
import { saveAllergens } from '../workflows/menu/save-allergens';
import { newAct, pick, readPhotos, readTermIds } from './example-shop';

type Container = ExecArgs['container'];

const CONSENT_TEXT =
    'Ja, bewaar mijn allergenen. Dit zijn verzonnen gegevens van de proefkeuken.';

async function ensureTerms(container: Container): Promise<void> {
    const known = await readTermIds(container);
    const missing = terms.filter(({ key }) => !known.has(key));
    if (missing.length === 0) {
        return;
    }
    const photos = await readPhotos(container);
    for (const term of missing) {
        const { address, description, drawing, kind, name, position } = term;
        await saveTerm(container).run({
            input: {
                ...newAct(),
                target: { kind, termId: null },
                wanted: {
                    address,
                    description,
                    drawing:
                        (drawing && photos.get(drawing)?.address) ?? null,
                    name,
                    position,
                },
            },
        });
    }
}

async function ensureAvoidedAllergens(container: Container): Promise<void> {
    const termIds = await readTermIds(container);
    const accounts = container.resolve(Modules.CUSTOMER);
    const people = container.resolve<PeopleService>(PEOPLE_MODULE);
    for (const { avoidedAllergens, email } of customers) {
        const [account] = await accounts.listCustomers({
            email,
            has_account: true,
        });
        if (!account || avoidedAllergens.length === 0) {
            continue;
        }
        const [profile] = await people.listCustomerProfiles({
            customer_id: account.id,
        });
        if ((profile?.allergens ?? null) === null) {
            await saveAllergens(container).run({
                input: {
                    actor: {
                        customerId: account.id,
                        kind: ActorKind.Customer,
                    },
                    wish: {
                        allergenIds: pick(termIds, avoidedAllergens),
                        consent: true,
                        consentText: CONSENT_TEXT,
                    },
                },
            });
        }
    }
}

export default async function loadTerms({
    container,
}: ExecArgs): Promise<void> {
    await ensureTerms(container);
    await ensureAvoidedAllergens(container);
}
