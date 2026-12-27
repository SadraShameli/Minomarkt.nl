import { SHOP_NAME } from '@minomarkt/shared/shop-name';
import type { OrganizationLeaf } from 'schema-dts';

import { routes } from '~/lib/routes';

import {
    fullAddress,
    nodeId,
    NodeName,
    otherNames,
    phone,
    pictureNode,
    profiles,
    type ShopFacts,
    STORE_NAME,
    summary,
    withoutEmpty,
} from './shop-facts';

const KVK_SCHEME = '0106';

export function organizationNode(facts: ShopFacts): OrganizationLeaf {
    const { settings, siteAddress, storeAddress } = facts;
    const { kvk, logo } = settings.company;
    const telephone = phone(facts);
    return withoutEmpty({
        '@id': nodeId(NodeName.Organization, siteAddress),
        '@type': 'Organization',
        alternateName: otherNames(facts),
        contactPoint:
            telephone === ''
                ? null
                : {
                      '@type': 'ContactPoint' as const,
                      availableLanguage: 'nl',
                      contactType: 'customer service',
                      telephone,
                  },
        description: summary(facts),
        identifier:
            kvk === ''
                ? null
                : {
                      '@type': 'PropertyValue' as const,
                      propertyID: 'KvK',
                      value: kvk,
                  },
        iso6523Code: kvk === '' ? null : `${KVK_SCHEME}:${kvk}`,
        logo:
            logo === null
                ? null
                : pictureNode(
                      logo,
                      nodeId(NodeName.OrganizationLogo, siteAddress),
                      facts,
                  ),
        name: SHOP_NAME,
        sameAs: profiles(facts),
        subOrganization: [
            {
                '@id': nodeId(NodeName.Restaurant, siteAddress),
                '@type': 'Restaurant',
                name: SHOP_NAME,
                url: fullAddress(routes.home, facts),
            },
            ...(storeAddress === null
                ? []
                : [
                      {
                          '@id': nodeId(NodeName.Store, siteAddress),
                          '@type': 'GroceryStore',
                          name: STORE_NAME,
                          url: fullAddress(storeAddress, facts),
                      } as const,
                  ]),
        ],
        url: fullAddress(routes.home, facts),
    });
}
