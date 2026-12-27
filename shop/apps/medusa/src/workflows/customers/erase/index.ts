import type { MedusaContainer } from '@medusajs/framework/types';
import { captureException } from '@sentry/bun';

import { describeError } from '~/lib/describe-error';
import { mapInGroups } from '~/lib/do-each';
import { account } from './account.ts';
import { carts, looseAddresses } from './carts.ts';
import { coupons } from './coupons.ts';
import { documents } from './documents.ts';
import { messages } from './messages.ts';
import { orderExtras } from './order-extras.ts';
import { orders } from './orders.ts';
import { brevo, measuring } from './outside.ts';
import { people } from './people.ts';
import { points } from './points.ts';
import { requests } from './requests.ts';
import { reviews } from './reviews.ts';
import type {
    ErasedPart,
    ExportedPart,
    PersonData,
    PersonSource,
    PersonSourceName,
} from './source.ts';
import { telegram } from './telegram.ts';
import { traces } from './traces.ts';

const SOURCES_AT_ONCE = 3;

export const PERSON_SOURCES: readonly PersonSource[] = [
    brevo,
    requests,
    measuring,
    telegram,
    messages,
    documents,
    points,
    reviews,
    coupons,
    people,
    orderExtras,
    orders,
    account,
    traces,
    carts,
    looseAddresses,
];

export interface SourceResult extends ErasedPart {
    readonly name: PersonSourceName;
}

export async function erasePersonData(
    scope: MedusaContainer,
    person: PersonData,
    alreadyDone: ReadonlySet<PersonSourceName> = new Set(),
): Promise<SourceResult[]> {
    const results: SourceResult[] = [];
    for (const { erase, name } of PERSON_SOURCES) {
        if (alreadyDone.has(name)) {
            continue;
        }
        try {
            results.push({ name, ...(await erase(scope, person)) });
        } catch (error) {
            captureException(
                new Error(`Erasing ${name} failed: ${describeError(error)}`),
            );
            results.push({ erased: 0, isDone: false, name });
        }
    }
    return results;
}

export async function exportPersonData(
    scope: MedusaContainer,
    person: PersonData,
): Promise<ExportedPart[]> {
    const parts = await mapInGroups(
        PERSON_SOURCES,
        SOURCES_AT_ONCE,
        (source) => source.export(scope, person),
    );
    return parts.flat();
}
