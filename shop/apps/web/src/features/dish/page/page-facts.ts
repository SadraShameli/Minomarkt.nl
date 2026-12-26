import 'server-only';

import type { Refusal } from '@minomarkt/shared/shapes/answers';
import { notFound } from 'next/navigation';
import { cache } from 'react';

import type { TrailLink } from '~/components/page/trail';
import { environment } from '~/environment';
import {
    type breadcrumbOf,
    type Crumb,
    type MetadataFacts,
} from '~/features/findability';
import { readPageLinks, readSite, type RecordView } from '~/server/content';
import { readSettings, readStatus } from '~/server/shop';
import { answerOrNull } from '~/views/parts/shop-answer';
import { shopFactsOf } from '~/views/parts/shop-facts';

const ORDER_PAGE: Crumb = { address: '/producten/', name: 'Eten bestellen' };
const PRIVACY_ADDRESS = '/privacybeleid/';

export function answered<Result extends object>(
    answer: Refusal | Result,
): Result {
    return answerOrNull(answer) ?? notFound();
}

function crumbOf(record: RecordView | null, usual: Crumb): Crumb {
    return {
        address: record?.address ?? usual.address,
        name: record?.name || usual.name,
    };
}

export const readMetadataFacts = cache(async (): Promise<MetadataFacts> => {
    const [settings, site] = await Promise.all([readSettings(), readSite()]);
    return {
        place: answered(settings).company.address,
        site,
        siteAddress: environment.SITE_ADDRESS,
    };
});

export const readPageFacts = cache(async () => {
    const [settings, status, site, links] = await Promise.all([
        readSettings(),
        readStatus(),
        readSite(),
        readPageLinks(),
    ]);
    return {
        orderPage: crumbOf(links.order, ORDER_PAGE),
        privacyUrl: links.privacy?.address ?? PRIVACY_ADDRESS,
        shop: shopFactsOf({
            links,
            settings: answered(settings),
            site,
            status: answered(status),
        }),
    };
});

export function trailOf({
    links,
}: ReturnType<typeof breadcrumbOf>): TrailLink[] {
    return links.map(({ address, name }) =>
        address === null ? { title: name } : { title: name, url: address },
    );
}
