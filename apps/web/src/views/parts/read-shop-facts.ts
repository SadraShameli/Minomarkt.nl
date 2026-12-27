import 'server-only';

import { PAGE_LINKS, PageLink } from '~/content/utilities/page-link-list';
import { environment } from '~/environment';
import type { ShopFacts } from '~/features/findability';
import { type PageLinksView, readPageLinks } from '~/server/content/page-links';
import { readSite } from '~/server/content/site';
import { readSettings, readStatus } from '~/server/shop';

import { answerOrNull } from './shop-answer';

function addressOf(links: PageLinksView, link: PageLink): string {
    return links[link]?.address ?? `/${PAGE_LINKS[link].usualAddress}/`;
}

export async function readShopFacts(): Promise<ShopFacts | null> {
    const [settings, status, site, links] = await Promise.all([
        readSettings(),
        readStatus(),
        readSite(),
        readPageLinks(),
    ]);
    const [known, now] = [answerOrNull(settings), answerOrNull(status)];

    return (
        known &&
        now && {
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
