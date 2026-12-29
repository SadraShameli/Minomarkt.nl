import { LOCALES } from '@minomarkt/shared/values/locale';
import { Weekday } from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import { organizationNode } from '~/features/findability/structured-data/organization';
import {
    cateringNode,
    websiteNode,
} from '~/features/findability/structured-data/pages';
import { restaurantNode } from '~/features/findability/structured-data/restaurant';
import { storeNode } from '~/features/findability/structured-data/store';

import { facts, factsIn, SITE, withSettings } from './facts';

const NAMES = [
    'Mino Grill & Toast',
    'Mino Markt & Grill',
    'Mino Markt',
    'Minomarkt',
    'Mino Market',
    'Mino Markt De Mare',
    'Voorbeeldgrill',
];

const MAP =
    'https://www.google.com/maps/search/?api=1&query=Voorbeeld+%26+Zoon&query_place_id=example-place';

const PROFILES = [
    'https://instagram.com/example',
    'https://delivery.example.test/shop',
    MAP,
];

const page = {
    address: '/winkel/',
    description: 'Boodschappen in Voorbeeldstad.',
    photo: null,
    title: 'Winkel',
};

describe('the identity of each node', () => {
    it.each([
        [organizationNode(facts), 'schema-publishing-organization'],
        [websiteNode(facts), 'schema-website'],
        [restaurantNode(facts), 'restaurant'],
        [storeNode(facts), 'store'],
        [cateringNode(facts, page), 'catering'],
    ])('stays as it is today', (node, name) => {
        expect(node['@id']).toBe(`${SITE}/#${name}`);
    });
});

describe('the shop in every language', () => {
    it.each(LOCALES)('is the same one, at one address, in %s', (locale) => {
        const shop = factsIn(locale);
        for (const node of [
            organizationNode(shop),
            websiteNode(shop),
            restaurantNode(shop),
        ]) {
            expect(node['@id']).toMatch(`${SITE}/#`);
            expect(node.url).toBe(`${SITE}/`);
        }
    });

    it('has its words and pages in the language', () => {
        const node = restaurantNode(factsIn('de'));
        expect(node).toMatchObject({
            amenityFeature: [{ name: 'Kostenlos parken' }],
            hasMenu: `${SITE}/de/speisekarte/`,
            logo: `${SITE}/api/media/file/logo.svg`,
        });
        expect(node.description).toMatch(
            /^Mino Grill & Pizza in Voorbeeldstad: Halal-Pizzen/,
        );
    });
});

describe('the organization', () => {
    it('has every field of today', () => {
        expect(organizationNode(facts)).toEqual({
            '@id': `${SITE}/#schema-publishing-organization`,
            '@type': 'Organization',
            alternateName: NAMES,
            contactPoint: {
                '@type': 'ContactPoint',
                availableLanguage: 'nl',
                contactType: 'customer service',
                telephone: '+31200001234',
            },
            description:
                'Mino Grill & Pizza in winkelcentrum Voorbeeld, Voorbeeldstad: halal pizza’s, burgers en kapsalons om af te halen, en een Turkse en Perzische supermarkt en toko met een halal slager.',
            identifier: {
                '@type': 'PropertyValue',
                propertyID: 'KvK',
                value: '12345678',
            },
            iso6523Code: '0106:12345678',
            logo: {
                '@id': `${SITE}/#schema-organization-logo`,
                '@type': 'ImageObject',
                contentUrl: `${SITE}/api/media/file/logo.svg`,
                height: '543',
                url: `${SITE}/api/media/file/logo.svg`,
                width: '1280',
            },
            name: 'Mino Grill & Pizza',
            sameAs: PROFILES,
            subOrganization: [
                {
                    '@id': `${SITE}/#restaurant`,
                    '@type': 'Restaurant',
                    name: 'Mino Grill & Pizza',
                    url: `${SITE}/`,
                },
                {
                    '@id': `${SITE}/#store`,
                    '@type': 'GroceryStore',
                    name: 'Mino Markt',
                    url: `${SITE}/winkel/`,
                },
            ],
            url: `${SITE}/`,
        });
    });

    it('leaves out what is not filled in', () => {
        const node = organizationNode({
            ...withSettings({
                company: { kvk: '', logo: null, phone: '', socials: [] },
                keys: { googleMapsPlaceId: '' },
                restaurant: { deliveryUrl: '' },
            }),
            storeAddress: null,
        });
        for (const field of [
            'contactPoint',
            'identifier',
            'iso6523Code',
            'logo',
            'sameAs',
        ]) {
            expect(node).not.toHaveProperty(field);
        }
        expect(node.subOrganization).toHaveLength(1);
    });
});

describe('the site', () => {
    it('has its name, other names and icon', () => {
        expect(websiteNode(facts)).toMatchObject({
            alternateName: NAMES,
            image: {
                '@id': `${SITE}/#schema-site-logo`,
                height: '512',
                url: `${SITE}/api/media/file/icoon.png`,
                width: '512',
            },
            name: 'Mino Grill & Pizza',
            url: `${SITE}/`,
        });
    });
});

describe('the restaurant', () => {
    it('has every field of today', () => {
        const node = restaurantNode(facts);
        expect(node).toMatchObject({
            acceptsReservations: false,
            alternateName: [
                'Mino Grill & Toast',
                'Mino Markt & Grill',
                'Voorbeeldgrill',
            ],
            description:
                'Mino Grill & Pizza in winkelcentrum Voorbeeld, Voorbeeldstad: halal pizza’s, döner, burgers, kapsalons en schotels van de grill om af te halen.',
            address: {
                '@type': 'PostalAddress',
                addressCountry: 'NL',
                addressLocality: 'Voorbeeldstad',
                addressRegion: 'Noord-Holland',
                postalCode: '1234 AB',
                streetAddress: 'Voorbeeldstraat 1',
            },
            amenityFeature: [{ name: 'Gratis parkeren', value: true }],
            areaServed: 'Voorbeeldstad',
            currenciesAccepted: 'EUR',
            email: 'winkel@example.test',
            geo: { latitude: 52.12345, longitude: 4.54321 },
            hasMap: MAP,
            hasMenu: `${SITE}/menu/`,
            image: `${SITE}/api/media/file/zaak.webp`,
            logo: `${SITE}/api/media/file/logo.svg`,
            parentOrganization: {
                '@id': `${SITE}/#schema-publishing-organization`,
            },
            paymentAccepted: ['Cash', 'iDEAL'],
            potentialAction: {
                target: { urlTemplate: `${SITE}/producten/` },
            },
            priceRange: '€€',
            sameAs: PROFILES,
            servesCuisine: ['Turks', 'Pizza'],
            telephone: '+31200001234',
        });
        expect(node.openingHoursSpecification).toHaveLength(7);
    });

    it('leaves out an address and a place that are not complete', () => {
        const node = restaurantNode(
            withSettings({
                company: {
                    address: {
                        ...facts.settings.company.address,
                        latitude: null,
                        street: '',
                    },
                },
                restaurant: { photo: null },
            }),
        );
        expect(node).not.toHaveProperty('address');
        expect(node).not.toHaveProperty('geo');
        expect(node.image).toBe(`${SITE}/api/media/file/logo.svg`);
    });

    it('points to the menu on the same page', () => {
        const id = `${SITE}/menu/#menu`;
        expect(restaurantNode(facts, id).hasMenu).toEqual({ '@id': id });
    });

    it('names closed days and days with other hours', () => {
        const node = restaurantNode({
            ...facts,
            status: {
                ...facts.status,
                otherDays: [
                    {
                        closed: true,
                        closes: null,
                        day: '2027-01-06',
                        opens: null,
                    },
                    {
                        closed: false,
                        closes: '18:00',
                        day: '2027-01-07',
                        opens: '13:00',
                    },
                ],
                pickupHours: [
                    {
                        closed: true,
                        closes: null,
                        opens: null,
                        weekday: Weekday.Monday,
                    },
                    {
                        closed: false,
                        closes: '21:00',
                        opens: '12:00',
                        weekday: Weekday.Tuesday,
                    },
                ],
            },
        });
        expect(node.openingHoursSpecification).toEqual([
            {
                '@type': 'OpeningHoursSpecification',
                closes: '21:00',
                dayOfWeek: 'https://schema.org/Tuesday',
                opens: '12:00',
            },
            {
                '@type': 'OpeningHoursSpecification',
                closes: '00:00',
                opens: '00:00',
                validFrom: '2027-01-06',
                validThrough: '2027-01-06',
            },
            {
                '@type': 'OpeningHoursSpecification',
                closes: '18:00',
                opens: '13:00',
                validFrom: '2027-01-07',
                validThrough: '2027-01-07',
            },
        ]);
    });
});

describe('the shop and catering', () => {
    it('has the own hours, name and price range of the shop', () => {
        const hours: unknown = expect.arrayContaining([
            expect.objectContaining({ closes: '19:00', opens: '09:00' }),
        ]);
        expect(storeNode(facts, page)).toMatchObject({
            description: page.description,
            hasMap: 'https://www.google.com/maps/search/?api=1&query=Mino+Markt&query_place_id=example-store',
            image: `${SITE}/api/media/file/zaak.webp`,
            name: 'Mino Markt',
            openingHoursSpecification: hours,
            priceRange: '€',
            url: `${SITE}/winkel/`,
        });
    });

    it('keeps the page of the shop, and names no place it does not have', () => {
        const node = storeNode(
            withSettings({ keys: { shopGoogleMapsPlaceId: '' } }),
        );
        expect(node.url).toBe(`${SITE}/winkel/`);
        expect(node).not.toHaveProperty('description');
        expect(node).not.toHaveProperty('hasMap');
        expect(storeNode({ ...facts, storeAddress: null })).not.toHaveProperty(
            'url',
        );
    });

    it('offers catering by the restaurant', () => {
        expect(
            cateringNode(facts, {
                address: '/catering/',
                description: 'Eten voor je groep.',
                title: 'Catering',
            }),
        ).toEqual({
            '@id': `${SITE}/#catering`,
            '@type': 'Service',
            areaServed: 'Voorbeeldstad',
            description: 'Eten voor je groep.',
            name: 'Catering',
            provider: { '@id': `${SITE}/#restaurant` },
            serviceType: 'Catering',
            url: `${SITE}/catering/`,
        });
    });
});
