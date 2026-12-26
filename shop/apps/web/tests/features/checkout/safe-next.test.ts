import { describe, expect, it } from 'vitest';

import { safeNext } from '~/features/checkout/safe-next';

const PAGE = 'https://shop.example.test/afrekenen/';

describe('safeNext', () => {
    it.each([
        [
            '/afrekenen/order-received/1/?key=abc',
            'https://shop.example.test/afrekenen/order-received/1/?key=abc',
        ],
        [
            'https://www.mollie.com/checkout/select/1',
            'https://www.mollie.com/checkout/select/1',
        ],
    ])('goes to %s', (address, next) => {
        expect(safeNext(address, PAGE)).toBe(next);
    });

    it.each([
        'https://evil.example.test/',
        '//evil.example.test/',
        'https://mollie.com.evil.example.test/',
        'https://notmollie.com/',
        'http://www.mollie.com/',
        'javascript:alert(1)',
        'https://',
    ])('does not go to %s', (address) => {
        expect(safeNext(address, PAGE)).toBeNull();
    });

    it('goes to the pretend Mollie of a local shop', () => {
        expect(
            safeNext('http://localhost:4400/pay/1', 'https://localhost:4300/'),
        ).toBe('http://localhost:4400/pay/1');
    });
});
