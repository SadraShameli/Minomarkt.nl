import type { ServiceLeaf } from 'schema-dts';

import { nodeId, NodeName, referTo } from './ids';
import { fullAddress, type ShopFacts } from './shop-facts';
import type { DescribedPage } from './store';
import { withoutEmpty } from './without-empty';

export function cateringNode(
    facts: ShopFacts,
    { address, description, title }: Omit<DescribedPage, 'photo'>,
): ServiceLeaf {
    return withoutEmpty({
        '@id': nodeId(NodeName.Catering, facts.siteAddress),
        '@type': 'Service',
        areaServed: facts.settings.restaurant.areaServed,
        description,
        name: title,
        provider: referTo(NodeName.Restaurant, facts.siteAddress),
        serviceType: 'Catering',
        url: fullAddress(address, facts),
    });
}
