import { localizedPath } from '@minomarkt/shared/locale-path';
import { cleanPhone } from '@minomarkt/shared/phone';
import type { ShopStatus } from '@minomarkt/shared/shapes/pickup';
import {
    type SiteSettings,
    SocialIcon,
} from '@minomarkt/shared/shapes/site-settings';
import { SHOP_NAME, STORE_NAME } from '@minomarkt/shared/shop-name';
import type {
    GeoCoordinates,
    IdReference,
    ImageObject,
    PostalAddress,
} from 'schema-dts';

import type { PhotoView } from '~/content/utilities/photo-from-media';
import { atPlace, type InLanguage } from '~/features/findability/in-language';
import { routes } from '~/lib/routes';

export const CURRENCY = 'EUR';
export const COUNTRY = 'NL';

const REGION = 'Noord-Holland';

const FORMER_NAMES = ['Mino Grill & Toast', 'Mino Markt & Grill'] as const;

const STORE_NAMES: readonly string[] = [
    STORE_NAME,
    'Minomarkt',
    'Mino Market',
    'Mino Markt De Mare',
];

const MAPS_SEARCH = 'https://www.google.com/maps/search/';

const MESSAGING_HOSTS: ReadonlySet<string> = new Set([
    'api.whatsapp.com',
    'wa.me',
    'whatsapp.com',
    'www.whatsapp.com',
]);

export interface ShopFacts extends InLanguage {
    readonly icon: PhotoView | null;
    readonly menuAddress: string;
    readonly orderAddress: string;
    readonly settings: SiteSettings;
    readonly siteAddress: string;
    readonly status: ShopStatus;
    readonly storeAddress: string | null;
}

export type Site = Pick<ShopFacts, 'locale' | 'siteAddress'>;

export function fullAddress(
    address: string,
    { locale, siteAddress }: Site,
): string {
    return new URL(localizedPath(address, locale), siteAddress).href;
}

export function homeAddress({
    siteAddress,
}: Pick<ShopFacts, 'siteAddress'>): string {
    return new URL(routes.home, siteAddress).href;
}

export function otherNames({ settings }: ShopFacts): readonly string[] {
    return [
        ...new Set([
            ...FORMER_NAMES,
            ...STORE_NAMES,
            ...settings.restaurant.alternateNames,
        ]),
    ].filter((name) => name !== '' && name !== SHOP_NAME);
}

export function namesOfRestaurant(facts: ShopFacts): readonly string[] {
    return otherNames(facts).filter((name) => !STORE_NAMES.includes(name));
}

export function summary(
    facts: ShopFacts,
    of: 'restaurant' | 'summary' = 'summary',
): string {
    return facts.t(`structured.${of}`, {
        shop: SHOP_NAME,
        town: atPlace(facts.settings.company.address, facts),
    });
}

function addressOnMaps(name: string, placeId: string): string | null {
    if (placeId === '') {
        return null;
    }
    const question = new URLSearchParams({
        api: '1',
        query: name,
        query_place_id: placeId,
    });
    return `${MAPS_SEARCH}?${question.toString()}`;
}

export function mapsAddress({ settings }: ShopFacts): string | null {
    const { googleMapsPlaceId, googleMapsPlaceName } = settings.keys;
    return addressOnMaps(googleMapsPlaceName || SHOP_NAME, googleMapsPlaceId);
}

export function storeMapsAddress({ settings }: ShopFacts): string | null {
    return addressOnMaps(STORE_NAME, settings.keys.shopGoogleMapsPlaceId);
}

export function profiles(facts: ShopFacts): readonly string[] {
    const { company, restaurant } = facts.settings;
    const addresses = [
        ...company.socials
            .filter(({ icon }) => icon !== SocialIcon.WhatsApp)
            .map(({ url }) => url),
        restaurant.deliveryUrl,
        mapsAddress(facts) ?? '',
    ];
    return [...new Set(addresses)].filter((address) => {
        const host = URL.parse(address)?.hostname;
        return host !== undefined && !MESSAGING_HOSTS.has(host);
    });
}

export function phone({ settings }: ShopFacts): string {
    return cleanPhone(settings.company.phone) ?? '';
}

function postalAddress({ settings }: ShopFacts): PostalAddress | null {
    const { city, postcode, street } = settings.company.address;
    return street === '' || city === ''
        ? null
        : withoutEmpty({
              '@type': 'PostalAddress',
              addressCountry: COUNTRY,
              addressLocality: city,
              addressRegion: REGION,
              postalCode: postcode,
              streetAddress: street,
          });
}

function placeOnMap({ settings }: ShopFacts): GeoCoordinates | null {
    const { latitude, longitude } = settings.company.address;
    return latitude === null || longitude === null
        ? null
        : { '@type': 'GeoCoordinates', latitude, longitude };
}

export function photoAddress(
    photo: PhotoView | null,
    facts: Site,
): string | null {
    return photo === null ? null : fullAddress(photo.address, facts);
}

export function pictureNode(
    photo: PhotoView,
    id: string,
    facts: ShopFacts,
): ImageObject {
    const address = fullAddress(photo.address, facts);
    return withoutEmpty({
        '@id': id,
        '@type': 'ImageObject',
        contentUrl: address,
        height: photo.height?.toString() ?? null,
        url: address,
        width: photo.width?.toString() ?? null,
    });
}

export const NodeName = {
    Catering: 'catering',
    Menu: 'menu',
    Organization: 'schema-publishing-organization',
    OrganizationLogo: 'schema-organization-logo',
    Restaurant: 'restaurant',
    Store: 'store',
    Website: 'schema-website',
    WebsiteIcon: 'schema-site-logo',
} as const;

export type NodeName = (typeof NodeName)[keyof typeof NodeName];

export function nodeId(name: NodeName, siteAddress: string): string {
    return new URL(`${routes.home}#${name}`, siteAddress).href;
}

export function referTo(name: NodeName, siteAddress: string): IdReference {
    return { '@id': nodeId(name, siteAddress) };
}

type WithoutEmpty<Node extends { readonly '@type': string }> = Pick<
    Node,
    '@type'
> & {
    [Key in Exclude<keyof Node, '@type'>]?: Exclude<Node[Key], null>;
};

function isEmpty(value: unknown): boolean {
    return (
        value === null ||
        value === undefined ||
        value === '' ||
        (Array.isArray(value) && value.length === 0)
    );
}

export function withoutEmpty<const Node extends { readonly '@type': string }>(
    node: Node,
): WithoutEmpty<Node> {
    return Object.fromEntries(
        Object.entries(node).filter(([, value]) => !isEmpty(value)),
    ) as WithoutEmpty<Node>;
}

export function localBusiness(facts: ShopFacts) {
    return {
        address: postalAddress(facts),
        amenityFeature: [
            {
                '@type': 'LocationFeatureSpecification',
                name: facts.t('structured.parking'),
                value: true,
            },
        ],
        email: facts.settings.company.email,
        geo: placeOnMap(facts),
        parentOrganization: referTo(NodeName.Organization, facts.siteAddress),
        telephone: phone(facts),
    } as const;
}
