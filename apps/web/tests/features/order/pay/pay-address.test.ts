import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    trustedPayAddress,
    whereToPay,
} from '~/features/order/pay/pay-address';

vi.mock('~/environment', () => ({
    environment: { SITE_ADDRESS: 'https://shop.example.test' },
}));

afterEach(() => {
    vi.unstubAllEnvs();
});

describe('where a payment may go', () => {
    it('goes to Mollie and to our own pages', () => {
        const mollie = 'https://www.mollie.com/checkout/example';
        expect(trustedPayAddress(mollie)).toBe(mollie);
        expect(trustedPayAddress('/afrekenen/bestelling-ontvangen/1001/')).toBe(
            'https://shop.example.test/afrekenen/bestelling-ontvangen/1001/',
        );
    });

    it('keeps the direct iDEAL link for checkout and continued payment', () => {
        const address = '/afrekenen/bestelling-ontvangen/1/?code=abc';
        const payAddress = 'https://pay.ideal.nl/example?token=abc';
        expect(whereToPay({ address, payAddress })).toBe(payAddress);
        expect(trustedPayAddress(payAddress)).toBe(payAddress);
    });

    it.each([
        'http://pay.ideal.nl/checkout',
        'https://pay.ideal.nl:8443/checkout',
        'https://pay.ideal.nl.example.test/checkout',
        'https://pay.ideal.nl@example.test/checkout',
        'https://other.ideal.nl/checkout',
        'https://mollie.com.example.test/checkout',
        'https://notmollie.com/checkout',
        'http://www.mollie.com/checkout',
        '//other.example.test/',
        'javascript:void(0)',
        'https://',
    ])('goes nowhere for %s', (address) => {
        expect(trustedPayAddress(address)).toBeNull();
    });

    it('knows the pretend Mollie only on this computer', () => {
        const pretend = 'http://localhost:4010/checkout/example';
        vi.stubEnv('SHOP_MODE', 'local');
        expect(trustedPayAddress(pretend)).toBe(pretend);
        vi.stubEnv('SHOP_MODE', 'live');
        expect(trustedPayAddress(pretend)).toBeNull();
    });

    it('goes to the order when there is nowhere safe to pay', () => {
        const address = '/afrekenen/bestelling-ontvangen/1/?code=abc';
        const payAddress = 'https://www.mollie.com/checkout/example';
        expect(whereToPay({ address, payAddress })).toBe(payAddress);
        expect(whereToPay({ address, payAddress: null })).toBe(address);
        expect(
            whereToPay({ address, payAddress: 'https://evil.example.test/' }),
        ).toBe(address);
    });
});
