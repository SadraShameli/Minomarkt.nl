import { SHOP_NAME } from '@minomarkt/shared/shop-name';
import type { RestaurantLeaf } from 'schema-dts';

import { nodeId, NodeName } from './ids';
import { localBusiness } from './local-business';
import { otherHours, weekHours } from './opening-hours';
import {
    CURRENCY,
    fullAddress,
    mapsAddress,
    otherNames,
    photoAddress,
    profiles,
    type ShopFacts,
    summary,
} from './shop-facts';
import { withoutEmpty } from './without-empty';

const PICKUP = 'http://purl.org/goodrelations/v1#DeliveryModePickUp';

const ORDER_PLATFORMS = [
    'https://schema.org/DesktopWebPlatform',
    'https://schema.org/MobileWebPlatform',
] as const;

export function restaurantNode(
    facts: ShopFacts,
    menuNodeId: string | null = null,
): RestaurantLeaf {
    const { menuAddress, orderAddress, settings, siteAddress, status } = facts;
    const { company, restaurant } = settings;
    const logo = photoAddress(company.logo, facts);
    return withoutEmpty({
        '@id': nodeId(NodeName.Restaurant, siteAddress),
        '@type': 'Restaurant',
        ...localBusiness(facts),
        acceptsReservations: restaurant.acceptsReservations,
        alternateName: otherNames(facts),
        areaServed: restaurant.areaServed,
        currenciesAccepted: CURRENCY,
        description: summary(facts),
        hasMap: mapsAddress(facts),
        hasMenu:
            menuNodeId === null
                ? fullAddress(menuAddress, facts)
                : { '@id': menuNodeId },
        image: photoAddress(restaurant.photo, facts) ?? logo,
        logo,
        name: SHOP_NAME,
        openingHoursSpecification: [
            ...weekHours(status.pickupHours),
            ...otherHours(status.otherDays),
        ],
        paymentAccepted: restaurant.paymentAccepted,
        potentialAction: {
            '@type': 'OrderAction',
            deliveryMethod: { '@id': PICKUP },
            target: {
                '@type': 'EntryPoint',
                actionPlatform: ORDER_PLATFORMS,
                urlTemplate: fullAddress(orderAddress, facts),
            },
        },
        priceRange: restaurant.priceRange,
        sameAs: profiles(facts),
        servesCuisine: restaurant.cuisines,
        url: fullAddress('/', facts),
    });
}
