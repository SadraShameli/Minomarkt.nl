import 'server-only';

import { isPlacedAt, shownAddress } from '@minomarkt/shared/placed';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import type { Menu } from '@minomarkt/shared/shapes/catalogue';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { cache } from 'react';

import type { TrailLink } from '~/components/page/trail';
import { USUAL_ADDRESSES } from '~/content/utilities/usual-addresses';
import { environment } from '~/environment';
import {
    type breadcrumbOf,
    type Crumb,
    type MetadataFacts,
} from '~/features/findability';
import { readInLanguage } from '~/features/findability/read-in-language';
import type { RecordView } from '~/server/content-view';
import { readPageLinks } from '~/server/content/page-links';
import { readSite } from '~/server/content/site';
import { readMenu, readMenuWithDraft, readSettings } from '~/server/shop';
import { readShopFacts } from '~/views/parts/read-shop-facts';
import { answerOrNull } from '~/views/parts/shop-answer';

function answered<Result extends object>(
    answer: Refusal | Result,
): Result {
    return answerOrNull(answer) ?? notFound();
}

export async function readShownMenu(previewCode: string | null): Promise<Menu> {
    return answered(
        await (previewCode === null
            ? readMenu()
            : readMenuWithDraft(previewCode)),
    );
}

export async function readDutchAddress(
    list: 'dishes' | 'packages',
    address: string,
): Promise<string> {
    const menu = answered(await readMenu());
    const item = menu[list].find((placed) => isPlacedAt(placed, address));
    if (item !== undefined && shownAddress(item) !== address) {
        notFound();
    }
    return item?.address ?? address;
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
        ...(await readInLanguage()),
        place: answered(settings).company.address,
        site,
        siteAddress: environment.SITE_ADDRESS,
    };
});

export const readPageFacts = cache(async () => {
    const [links, shop, common, t] = await Promise.all([
        readPageLinks(),
        readShopFacts(),
        getTranslations('common'),
        getTranslations('menu'),
    ]);
    return {
        homeName: common('home'),
        orderPage: crumbOf(links.order, {
            address: USUAL_ADDRESSES.order,
            name: t('orderPage'),
        }),
        privacyUrl: links.privacy?.address ?? USUAL_ADDRESSES.privacy,
        shop: shop ?? notFound(),
    };
});

export function trailOf({
    links,
}: ReturnType<typeof breadcrumbOf>): TrailLink[] {
    return links.map(({ address, name }) =>
        address === null ? { title: name } : { title: name, url: address },
    );
}
