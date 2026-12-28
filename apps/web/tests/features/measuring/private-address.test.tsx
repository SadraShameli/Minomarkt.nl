import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    hasPrivateParameter,
    isPrivateAddress,
    openPrivatePage,
    PRIVATE_PARAMETERS,
} from '~/features/measuring/private-address';

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('private addresses', () => {
    it.each([
        '/afrekenen/bestelling-ontvangen/1001/',
        '/afrekenen/bestelling-ontvangen/1001/',
        '/fa/checkout/order-received/1001/',
        '/pl/kasa/zaplac/1001/',
        '/afrekenen/bestelling-ontvangen/1001/bon/',
        '/afrekenen/betalen/1001/',
        '/afrekenen/testbestelling/',
        '/account/link/',
        '/account/link/open',
        '/account/link',
        '/account/google/',
        '/account/opnieuw/',
        '/nieuwsbrief/bevestigd/',
        '/afmelden/',
        '/voorraadmelding/',
        '/winkelmail/',
        '/mijn-gegevens/',
        '/voorbeeld/nl/pages/1/',
        'https://shop.example.test/afmelden/',
    ])('keeps %s private', (address) => {
        expect(isPrivateAddress(address)).toBe(true);
    });

    it.each(PRIVATE_PARAMETERS)('keeps an address with %s private', (name) => {
        expect(isPrivateAddress(`/menu/?a=1&${name}=invented`)).toBe(true);
        expect(isPrivateAddress(`/menu/?${name}`)).toBe(true);
    });

    it.each([
        '/',
        '/menu/',
        '/afrekenen/',
        '/account/',
        '/account/bestellingen/',
        '/zoeken/?zoek=code',
        '/producten/?categorie=pizza',
        '/?utm_source=qr',
        '/account/linkerhand/',
    ])('leaves %s open', (address) => {
        expect(isPrivateAddress(address)).toBe(false);
    });

    it('sees a private part apart from a private page', () => {
        const page = '/afrekenen/bestelling-ontvangen/1001/';
        expect(hasPrivateParameter(page)).toBe(false);
        expect(hasPrivateParameter(`${page}?code=invented`)).toBe(true);
    });

    it('opens a private page with a full load', () => {
        const assign = vi
            .spyOn(window.location, 'assign')
            .mockReturnValue(undefined);
        openPrivatePage('/account/link/');
        expect(assign).toHaveBeenCalledExactlyOnceWith('/account/link/');
    });
});
