import 'server-only';

import { PageLink } from '~/content/utilities/page-link-list';
import { USUAL_ADDRESSES } from '~/content/utilities/usual-addresses';
import { environment } from '~/environment';
import type { ShopFacts } from '~/features/findability';
import { readInLanguage } from '~/features/findability/read-in-language';
import { type PageLinksView, readPageLinks } from '~/server/content/page-links';
import { readSite } from '~/server/content/site';
import { readSettings, readStatus } from '~/server/shop';

import { answerOrNull } from './shop-answer';

function addressOf(links: PageLinksView, link: PageLink): string {
    return links[link]?.address ?? USUAL_ADDRESSES[link];
}

export async function readShopFacts(): Promise<ShopFacts | null> {
    const [settings, status, site, links, language] = await Promise.all([
        readSettings(),
        readStatus(),
        readSite(),
        readPageLinks(),
        readInLanguage(),
    ]);
    const [known, now] = [answerOrNull(settings), answerOrNull(status)];

    return (
        known &&
        now && {
            ...language,
            icon: site.icon,
            menuAddress: addressOf(links, PageLink.Menu),
            orderAddress: addressOf(links, PageLink.Order),
            settings: known,
            siteAddress: environment.SITE_ADDRESS,
            status: now,
            storeAddress: links.shop?.address ?? null,
        }
    );
}
