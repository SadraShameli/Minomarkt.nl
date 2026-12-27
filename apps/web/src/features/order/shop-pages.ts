import 'server-only';

import { PAGE_LINKS, PageLink } from '~/content/utilities/page-link-list';
import { readPageLinks } from '~/server/content/page-links';

export interface ShopPages {
    readonly contactUrl: string;
    readonly orderUrl: string;
    readonly privacyUrl: string;
}

export async function readShopPages(): Promise<ShopPages> {
    const links = await readPageLinks();
    const addressOf = (link: PageLink): string =>
        links[link]?.address ?? `/${PAGE_LINKS[link].usualAddress}/`;
    return {
        contactUrl: addressOf(PageLink.Contact),
        orderUrl: addressOf(PageLink.Order),
        privacyUrl: addressOf(PageLink.Privacy),
    };
}
