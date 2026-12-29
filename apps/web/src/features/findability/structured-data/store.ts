import { STORE_NAME } from '@minomarkt/shared/shop-name';
import type { GroceryStoreLeaf } from 'schema-dts';

import type { PhotoView } from '~/content/utilities/photo-from-media';

import { weekHours } from './opening-hours';
import {
    CURRENCY,
    fullAddress,
    localBusiness,
    nodeId,
    NodeName,
    photoAddress,
    type ShopFacts,
    storeMapsAddress,
    withoutEmpty,
} from './shop-facts';

const PRICE_RANGE = '€';

export interface DescribedPage {
    readonly address: string;
    readonly description: string;
    readonly photo: PhotoView | null;
    readonly title: string;
}

export function storeNode(
    facts: ShopFacts,
    words: null | Pick<DescribedPage, 'description' | 'photo'> = null,
): GroceryStoreLeaf {
    const { settings, siteAddress, status, storeAddress } = facts;
    return withoutEmpty({
        '@id': nodeId(NodeName.Store, siteAddress),
        '@type': 'GroceryStore',
        ...localBusiness(facts),
        currenciesAccepted: CURRENCY,
        description: words?.description ?? null,
        hasMap: storeMapsAddress(facts),
        image:
            words === null
                ? null
                : photoAddress(words.photo ?? settings.restaurant.photo, facts),
        name: STORE_NAME,
        openingHoursSpecification: weekHours(status.shopHours),
        paymentAccepted: settings.restaurant.paymentAccepted,
        priceRange: PRICE_RANGE,
        url: storeAddress === null ? null : fullAddress(storeAddress, facts),
    });
}
