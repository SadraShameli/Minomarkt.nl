import 'server-only';

import { PageLink } from '~/content/utilities/page-link-list';
import { USUAL_ADDRESSES } from '~/content/utilities/usual-addresses';
import { readPageLinks } from '~/server/content/page-links';

export interface ShopPages {
    readonly contactUrl: string;
    readonly orderUrl: string;
    readonly privacyUrl: string;
}

export async function readShopPages(): Promise<ShopPages> {
    const links = await readPageLinks();
    const addressOf = (link: PageLink): string =>
        links[link]?.address ?? USUAL_ADDRESSES[link];
    return {
        contactUrl: addressOf(PageLink.Contact),
        orderUrl: addressOf(PageLink.Order),
        privacyUrl: addressOf(PageLink.Privacy),
    };
}
