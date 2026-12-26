import { SHOP_NAME } from '@minomarkt/shared/shop-name';
import type { WebSiteLeaf } from 'schema-dts';

import { nodeId, NodeName } from './ids';
import {
    fullAddress,
    otherNames,
    pictureNode,
    type ShopFacts,
} from './shop-facts';
import { withoutEmpty } from './without-empty';

export function websiteNode(facts: ShopFacts): WebSiteLeaf {
    const { icon, siteAddress } = facts;
    return withoutEmpty({
        '@id': nodeId(NodeName.Website, siteAddress),
        '@type': 'WebSite',
        alternateName: otherNames(facts),
        image:
            icon === null
                ? null
                : pictureNode(
                      icon,
                      nodeId(NodeName.WebsiteIcon, siteAddress),
                      facts,
                  ),
        name: SHOP_NAME,
        url: fullAddress('/', facts),
    });
}
