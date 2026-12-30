import { paymentAddress } from '@minomarkt/shared/payment-address';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { whereToPay } from '~/features/order/pay/pay-address';

const address = '/afrekenen/bestelling-ontvangen/1/?code=abc';

afterEach(() => {
    vi.unstubAllEnvs();
});

describe('checkout links from Mollie', () => {
    it.each([
        'https://www.mollie.com/checkout/example',
        'https://pay.ideal.nl/example?token=abc',
        'https://bank.example.test/pay?flow=a%2Bb&step=2',
        'https://wallet.example.test/pay#step',
    ])('keeps %s for new and continued payments', (payAddress) => {
        vi.stubEnv('SHOP_MODE', 'live');
        expect(whereToPay({ address, payAddress })).toBe(payAddress);
        expect(paymentAddress(payAddress)).toBe(payAddress);
    });

    it.each([
        null,
        'http://pay.ideal.nl/checkout',
        'https://pay.ideal.nl:8443/checkout',
        'https://@bank.example.test/',
        'https://localhost/',
        'https://bank.localhost/',
        'https://router.local/',
        'https://shop.internal/',
        'https://127.0.0.1/',
        'https://[::1]/',
        'https://2130706433/',
        'https://192.168.1.1/',
        'https://bank.example.test/pay now',
        'https://bank.example.test/\nother',
        'https://pay.ideal.nl@example.test/checkout',
        'https://user:pass@bank.example.test/',
        'http://www.mollie.com/checkout',
        '//other.example.test/',
        '/afrekenen/',
        'javascript:void(0)',
        'https://',
        'https:/example.test',
        'https:///example.test',
        String.raw`https://example.test\other`,
    ])('falls back to the private order for %s', (payAddress) => {
        expect(paymentAddress(payAddress)).toBeNull();
        expect(whereToPay({ address, payAddress })).toBe(address);
    });

    it('preserves long signed queries, repeated tags and fragments', () => {
        const tags = 'tag=one&tag=two&signed=a%2Bb%26c';
        const link = `https://bank.example.test/pay?${tags}&q=${'x'.repeat(
            10_000,
        )}#step`;
        expect(paymentAddress(link)).toBe(link);
    });

    it.each(['local', 'test', 'live'])('checks %s destinations', (mode) => {
        vi.stubEnv('SHOP_MODE', mode);
        const link = 'https://bank.example.test/pay?flow=ab%20cd';
        expect(paymentAddress(link)).toBe(link);
        expect(paymentAddress('http://bank.example.test/')).toBeNull();
    });

    it('knows the pretend Mollie only on this computer', () => {
        const pretend = 'http://localhost:4010/checkout/example';
        vi.stubEnv('SHOP_MODE', 'local');
        expect(paymentAddress(pretend)).toBe(pretend);
        vi.stubEnv('SHOP_MODE', 'test');
        expect(paymentAddress(pretend)).toBeNull();
        vi.stubEnv('SHOP_MODE', 'live');
        expect(paymentAddress(pretend)).toBeNull();
    });
});
