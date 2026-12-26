import 'server-only';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import { notFound } from 'next/navigation';
import { cache } from 'react';

import type { TrailLink } from '~/components/page/trail';
import { environment } from '~/environment';
import {
    type breadcrumbOf,
    type Crumb,
    type MetadataFacts,
    type ShopFacts,
} from '~/features/findability';
import { readPageLinks, readSite, type RecordView } from '~/server/content';
import { readSettings, readStatus } from '~/server/shop';

const ORDER_PAGE: Crumb = { address: '/producten/', name: 'Eten bestellen' };
const MENU_ADDRESS = '/menu/';
const PRIVACY_ADDRESS = '/privacybeleid/';

export function answered<Result extends object>(
    answer: Refusal | Result,
): Result {
    if (!isProblem(answer)) {
        return answer;
    }
    if (answer.code === ProblemCode.NotFound) {
        notFound();
    }
    throw new Error(`The shop refused a page with ${answer.code}.`);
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
    const orderPage = crumbOf(links.order, ORDER_PAGE);
    const shop: ShopFacts = {
        icon: site.icon,
        menuAddress: links.menu?.address ?? MENU_ADDRESS,
        orderAddress: orderPage.address,
        settings: answered(settings),
        siteAddress: environment.SITE_ADDRESS,
        status: answered(status),
        storeAddress: links.shop?.address ?? null,
    };
    return {
        orderPage,
        privacyUrl: links.privacy?.address ?? PRIVACY_ADDRESS,
        shop,
    };
});

export function trailOf({
    links,
}: ReturnType<typeof breadcrumbOf>): TrailLink[] {
    return links.map(({ address, name }) =>
        address === null ? { title: name } : { title: name, url: address },
    );
}
