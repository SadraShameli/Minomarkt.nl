import type { SiteSettings } from '@minomarkt/shared/shapes/site-settings';
import { Locale } from '@minomarkt/shared/values/locale';
import { DepositMode, Weekday } from '@minomarkt/shared/values/order';
import { translatorIn } from '@minomarkt/web/tests/translator-in';

import type { ShopFacts } from '~/features/findability/structured-data/shop-facts';

export const SITE = 'https://shop.example.test';

function hours(opens: string, closes: string) {
    return Object.values(Weekday).map((weekday) => ({
        closed: false,
        closes,
        opens,
        weekday,
    }));
}

const settings = {
    company: {
        address: {
            city: 'Voorbeeldstad',
            latitude: 52.12345,
            locality: 'winkelcentrum Voorbeeld',
            longitude: 4.54321,
            postcode: '1234 AB',
            street: 'Voorbeeldstraat 1',
        },
        email: 'winkel@example.test',
        kvk: '12345678',
        legalName: 'Voorbeeld B.V.',
        logo: {
            address: '/api/media/file/logo.svg',
            alternativeText: 'Logo',
            height: 543,
            id: '1',
            width: 1280,
        },
        phone: '020 000 12 34',
        socials: [
            {
                icon: 'instagram',
                name: 'Instagram',
                url: 'https://instagram.com/example',
            },
            { icon: null, name: 'App', url: 'https://wa.me/31600000000' },
        ],
        vat: '',
    },
    keys: {
        googleMapsKey: '',
        googleMapsPlaceId: 'example-place',
        googleMapsPlaceName: 'Voorbeeld & Zoon',
        shopGoogleMapsPlaceId: 'example-store',
        mollieProfileId: '',
        mollieTestMode: true,
    },
    messages: {
        confirmsByMail: true,
        confirmsBySms: false,
        stockAlertConfirm: true,
    },
    ordering: {
        cartDays: 3,
        cartDaysAccount: 10,
        depositMode: DepositMode.Included,
        enabled: true,
        maxItems: 100,
        maxPerDish: 20,
        maxWeightKg: 30,
        payMethods: [],
        reopensAt: null,
        showPickupNote: true,
        showSavedAddresses: true,
        waysToPay: [],
    },
    restaurant: {
        acceptsReservations: false,
        alternateNames: ['Voorbeeldgrill', 'Minomarkt'],
        areaServed: 'Voorbeeldstad',
        cuisines: ['Turks', 'Pizza'],
        deliveryUrl: 'https://delivery.example.test/shop',
        paymentAccepted: ['Cash', 'iDEAL'],
        photo: {
            address: '/api/media/file/zaak.webp',
            alternativeText: 'De zaak',
            id: '2',
        },
        priceRange: '€€',
    },
    services: { addressSearch: false, sms: false },
} satisfies Pick<
    SiteSettings,
    'company' | 'keys' | 'messages' | 'ordering' | 'restaurant' | 'services'
>;

export const facts: ShopFacts = {
    icon: {
        address: '/api/media/file/icoon.png',
        alternativeText: '',
        height: 512,
        id: '3',
        width: 512,
    },
    locale: Locale.Dutch,
    menuAddress: '/menu/',
    orderAddress: '/producten/',
    settings: settings as unknown as SiteSettings,
    siteAddress: SITE,
    status: {
        daysAhead: 7,
        leadMinutes: 20,
        now: '2027-01-04T11:00:00.000Z',
        orderingOn: true,
        otherDays: [],
        pickupHours: hours('12:00', '21:00'),
        reopensAt: null,
        shopHours: hours('09:00', '19:00'),
        slotMinutes: 15,
    },
    storeAddress: '/winkel/',
    t: translatorIn(Locale.Dutch, 'findability'),
};

export function factsIn(locale: Locale): ShopFacts {
    return { ...facts, locale, t: translatorIn(locale, 'findability') };
}

export function withSettings(changes: {
    readonly company?: Partial<SiteSettings['company']>;
    readonly keys?: Partial<SiteSettings['keys']>;
    readonly restaurant?: Partial<SiteSettings['restaurant']>;
}): ShopFacts {
    const { company, keys, restaurant } = facts.settings;
    return {
        ...facts,
        settings: {
            ...facts.settings,
            company: { ...company, ...changes.company },
            keys: { ...keys, ...changes.keys },
            restaurant: { ...restaurant, ...changes.restaurant },
        },
    };
}
