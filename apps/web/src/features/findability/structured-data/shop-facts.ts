import { cleanPhone } from '@minomarkt/shared/phone';
import type { ShopStatus } from '@minomarkt/shared/shapes/pickup';
import {
    type SiteSettings,
    SocialIcon,
} from '@minomarkt/shared/shapes/site-settings';
import { SHOP_NAME } from '@minomarkt/shared/shop-name';
import type { GeoCoordinates, ImageObject, PostalAddress } from 'schema-dts';

import type { PhotoView } from '~/content/utilities/photo-from-media';

import { withoutEmpty } from './without-empty';

export const STORE_NAME = 'Mino Markt';
export const CURRENCY = 'EUR';
export const COUNTRY = 'NL';
export const LANGUAGE = 'nl-NL';

const REGION = 'Noord-Holland';

const OTHER_NAMES = [
    'Mino Markt & Grill',
    STORE_NAME,
    'Minomarkt',
    'Mino Market',
    'Mino Markt De Mare',
] as const;

const MAPS_SEARCH = 'https://www.google.com/maps/search/';

const MESSAGING_HOSTS: ReadonlySet<string> = new Set([
    'api.whatsapp.com',
    'wa.me',
    'whatsapp.com',
    'www.whatsapp.com',
]);

export interface ShopFacts {
    readonly icon: PhotoView | null;
    readonly menuAddress: string;
    readonly orderAddress: string;
    readonly settings: SiteSettings;
    readonly siteAddress: string;
    readonly status: ShopStatus;
    readonly storeAddress: string | null;
}

export function fullAddress(
    address: string,
    { siteAddress }: Pick<ShopFacts, 'siteAddress'>,
): string {
    return new URL(address, siteAddress).href;
}

export function otherNames({ settings }: ShopFacts): readonly string[] {
    return [
        ...new Set([...OTHER_NAMES, ...settings.restaurant.alternateNames]),
    ].filter((name) => name !== '' && name !== SHOP_NAME);
}

export function summary({ settings }: ShopFacts): string {
    const { city, locality } = settings.company.address;
    return `${SHOP_NAME} in ${locality === '' ? city : locality}, ${city}: halal pizza’s, burgers en kapsalons om af te halen, en een Turkse en Perzische supermarkt en toko met een halal slager.`;
}

export function mapsAddress({ settings }: ShopFacts): string | null {
    const { googleMapsPlaceId, googleMapsPlaceName } = settings.keys;
    if (googleMapsPlaceId === '') {
        return null;
    }
    const question = new URLSearchParams({
        api: '1',
        query: googleMapsPlaceName === '' ? SHOP_NAME : googleMapsPlaceName,
        query_place_id: googleMapsPlaceId,
    });
    return `${MAPS_SEARCH}?${question.toString()}`;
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

export function postalAddress({ settings }: ShopFacts): PostalAddress | null {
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

export function placeOnMap({ settings }: ShopFacts): GeoCoordinates | null {
    const { latitude, longitude } = settings.company.address;
    return latitude === null || longitude === null
        ? null
        : { '@type': 'GeoCoordinates', latitude, longitude };
}

export function photoAddress(
    photo: PhotoView | null,
    facts: Pick<ShopFacts, 'siteAddress'>,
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
