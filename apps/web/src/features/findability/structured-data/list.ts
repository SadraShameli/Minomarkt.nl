import type { CollectionPageLeaf } from 'schema-dts';

import { isPrivateAddress } from '~/features/measuring';

import {
    fullAddress,
    NodeName,
    referTo,
    type ShopFacts,
    withoutEmpty,
} from './shop-facts';

interface ListedPage {
    readonly address: string;
    readonly name: string;
}

export function listNode(
    address: string,
    shown: readonly ListedPage[],
    site: Pick<ShopFacts, 'siteAddress'>,
): CollectionPageLeaf {
    const url = fullAddress(address, site);
    const items = shown.filter((page) => !isPrivateAddress(page.address));
    return withoutEmpty({
        '@id': `${url}#schema-webpage`,
        '@type': 'CollectionPage',
        isPartOf: referTo(NodeName.Website, site.siteAddress),
        mainEntity:
            items.length === 0
                ? null
                : {
                      '@type': 'ItemList' as const,
                      itemListElement: items.map((page, place) => ({
                          '@type': 'ListItem' as const,
                          name: page.name,
                          position: place + 1,
                          url: fullAddress(page.address, site),
                      })),
                  },
        publisher: referTo(NodeName.Organization, site.siteAddress),
        url,
    });
}
