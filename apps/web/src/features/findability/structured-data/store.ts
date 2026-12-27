import type { GroceryStoreLeaf } from 'schema-dts';

import type { PhotoView } from '~/content/utilities/photo-from-media';

import { nodeId, NodeName } from './ids';
import { localBusiness } from './local-business';
import { weekHours } from './opening-hours';
import {
    CURRENCY,
    fullAddress,
    photoAddress,
    type ShopFacts,
    STORE_NAME,
} from './shop-facts';
import { withoutEmpty } from './without-empty';

const PRICE_RANGE = '€';

export interface DescribedPage {
    readonly address: string;
    readonly description: string;
    readonly photo: PhotoView | null;
    readonly title: string;
}

export function storeNode(
    facts: ShopFacts,
    { address, description, photo }: DescribedPage,
): GroceryStoreLeaf {
    const { settings, siteAddress, status } = facts;
    return withoutEmpty({
        '@id': nodeId(NodeName.Store, siteAddress),
        '@type': 'GroceryStore',
        ...localBusiness(facts),
        currenciesAccepted: CURRENCY,
        description,
        image: photoAddress(photo ?? settings.restaurant.photo, facts),
        name: STORE_NAME,
        openingHoursSpecification: weekHours(status.shopHours),
        paymentAccepted: settings.restaurant.paymentAccepted,
        priceRange: PRICE_RANGE,
        url: fullAddress(address, facts),
    });
}
