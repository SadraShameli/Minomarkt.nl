import type { ShopStatus } from '@minomarkt/shared/shapes/pickup';
import type { SiteSettings } from '@minomarkt/shared/shapes/site-settings';

import { PAGE_LINKS, PageLink } from '~/content/page-link-list';
import { environment } from '~/environment';
import type { ShopFacts } from '~/features/findability';
import type { PageLinksView, SiteView } from '~/server/content';

interface ReadFacts {
    readonly links: PageLinksView;
    readonly settings: SiteSettings;
    readonly site: SiteView;
    readonly status: ShopStatus;
}

function addressOfLink(links: PageLinksView, link: PageLink): string {
    return links[link]?.address ?? `/${PAGE_LINKS[link].usualAddress}/`;
}

export function shopFactsOf({
    links,
    settings,
    site,
    status,
}: ReadFacts): ShopFacts {
    return {
        icon: site.icon,
        menuAddress: addressOfLink(links, PageLink.Menu),
        orderAddress: addressOfLink(links, PageLink.Order),
        settings,
        siteAddress: environment.SITE_ADDRESS,
        status,
        storeAddress: links.shop?.address ?? null,
    };
}
