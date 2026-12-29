import type { SiteSettings } from '@minomarkt/shared/shapes/site-settings';

import type { ShopPages } from '~/features/order/shop-pages';

import { facts } from '../findability/structured-data/facts';

export const EXAMPLE_PAGES: ShopPages = {
    contactUrl: '/contact/',
    orderUrl: '/producten/',
    privacyUrl: '/privacybeleid/',
};

export const EXAMPLE_SETTINGS: SiteSettings = {
    ...facts.settings,
    company: {
        ...facts.settings.company,
        address: {
            ...facts.settings.company.address,
            city: 'Voorbeeldstad',
            locality: 'Voorbeeldplein',
            postcode: '1234 AB',
            street: 'Voorbeeldstraat 1',
        },
        email: 'shop@example.test',
        phone: '+31612345678',
    },
    google: {
        customerClientId: '',
        measurementId: '',
        merchantAccountId: '123',
        tagManagerId: '',
    },
    points: { ...facts.settings.points, enabled: true },
    reviews: {
        googleUrl: 'https://reviews.example.test/',
        shopGoogleUrl: 'https://reviews.example.test/shop',
    },
};
