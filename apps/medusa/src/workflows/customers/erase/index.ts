import type { MedusaContainer } from '@medusajs/framework/types';
import { captureError } from '@minomarkt/observability/logger';
import { DEFAULT_LOCALE, type Locale } from '@minomarkt/shared/values/locale';

import { describeError } from '~/lib/describe-error';
import { mapInGroups } from '~/lib/do-each';

import { account } from './account';
import { carts, looseAddresses } from './carts';
import { coupons } from './coupons';
import { documents } from './documents';
import { messages } from './messages';
import { orderExtras } from './order-extras';
import { orders } from './orders';
import { brevo, measuring } from './outside';
import { people } from './people';
import { points } from './points';
import { requests } from './requests';
import { reviews } from './reviews';
import {
    type ErasedPart,
    type ExportedPart,
    exportWords,
    type PersonData,
    type PersonSource,
    type PersonSourceName,
} from './source';
import { telegram } from './telegram';
import { traces } from './traces';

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
            captureError(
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
    locale: Locale = DEFAULT_LOCALE,
): Promise<ExportedPart[]> {
    const words = exportWords(locale);
    const parts = await mapInGroups(PERSON_SOURCES, SOURCES_AT_ONCE, (source) =>
        source.export(scope, person, words),
    );
    return parts.flat();
}
