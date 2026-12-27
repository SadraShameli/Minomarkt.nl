import { DeviceType, PageType } from '@minomarkt/shared/shapes/measuring';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    currentDeviceType,
    currentPageType,
    pageTypeOf,
} from '~/features/measuring/page-types';

const SITE = 'https://shop.example.test';

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('the kind of page', () => {
    it.each([
        ['/', PageType.Home],
        ['/?utm_source=qr', PageType.Home],
        ['/pl/szukaj/?zoek=pizza', PageType.Search],
        ['/zoeken/', PageType.Search],
        ['/producten/', PageType.Catalogue],
        ['/categorie/pizza/', PageType.Catalogue],
        ['/dieet/vegetarisch/', PageType.Catalogue],
        ['/gerecht/margherita/', PageType.Product],
        ['/pakketten/', PageType.Bundles],
        ['/pakketten/samen/', PageType.Bundle],
        ['/kennisbank/', PageType.KnowledgeBase],
        ['/kennisbank/deeg/', PageType.Article],
        ['/menu/', PageType.Menu],
        ['/menu-tv/', PageType.MenuTv],
        ['/welkom/', PageType.WelcomeOffer],
        ['/winkelmandje/', PageType.Cart],
        ['/afrekenen/', PageType.Checkout],
        ['/account/bestellingen/', PageType.Account],
        ['/contact/', PageType.Form],
        ['/catering/', PageType.Form],
        ['/winkel/', PageType.Page],
        ['/constructor/', PageType.Page],
    ])('gives %s the kind %s', (path, type) => {
        expect(pageTypeOf(`${SITE}${path}`)).toBe(type);
    });

    it.each([
        ['404', PageType.NotFound],
        ['notice', PageType.Notice],
        ['invented', PageType.Menu],
        [null, PageType.Menu],
    ])('follows the mark %s of the page', (mark, type) => {
        const marked = mark === null ? null : { getAttribute: () => mark };
        vi.stubGlobal('document', { querySelector: () => marked });
        vi.stubGlobal('window', { location: { href: `${SITE}/menu/` } });
        expect(currentPageType()).toBe(type);
    });
});

describe('the kind of device', () => {
    it.each([
        [767, DeviceType.Mobile],
        [768, DeviceType.Tablet],
        [991, DeviceType.Tablet],
        [992, DeviceType.Desktop],
    ])('gives %d pixels the kind %s', (width, type) => {
        const matchMedia = (query: string) => ({
            matches: width < Number(/\d+/.exec(query)?.[0]),
        });
        vi.stubGlobal('window', { matchMedia });
        expect(currentDeviceType()).toBe(type);
    });
});
