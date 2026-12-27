import { NodeName, referTo } from './ids';
import { phone, placeOnMap, postalAddress, type ShopFacts } from './shop-facts';

const FREE_PARKING = {
    '@type': 'LocationFeatureSpecification',
    name: 'Gratis parkeren',
    value: true,
} as const;

export function localBusiness(facts: ShopFacts) {
    return {
        address: postalAddress(facts),
        amenityFeature: [FREE_PARKING],
        email: facts.settings.company.email,
        geo: placeOnMap(facts),
        parentOrganization: referTo(NodeName.Organization, facts.siteAddress),
        telephone: phone(facts),
    } as const;
}
