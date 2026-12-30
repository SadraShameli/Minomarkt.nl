import type { SearchParams } from 'nuqs/server';
import { describe, expect, it } from 'vitest';

import {
    payPageAddress,
    privateAddress,
    readAskedOrder,
} from '~/features/order/order-address';

const KEY = 'invented-key-1';

function ask(number: string, words: SearchParams = {}) {
    return readAskedOrder({
        params: Promise.resolve({ number }),
        searchParams: Promise.resolve(words),
    });
}

describe('the address of an order', () => {
    it('reads the number and the key, and nothing else', async () => {
        await expect(
            ask('1001', { code: KEY, pay_for_order: 'true' }),
        ).resolves.toEqual({ key: KEY, number: '1001' });
    });

    it('ignores long campaigns and repeated tags on return', async () => {
        await expect(
            ask('1001', {
                utm_campaign: 'x'.repeat(10_000),
                tag: ['one', 'two'],
                token: 'unrelated',
                id: 'another',
                code: KEY,
                next: 'https://other.example.test/',
            }),
        ).resolves.toEqual({ key: KEY, number: '1001' });
    });

    it('takes a missing or empty key as no key', async () => {
        const without = { key: null, number: '1001' };
        await expect(ask('1001')).resolves.toEqual(without);
        await expect(ask('1001', { code: '' })).resolves.toEqual(without);
    });

    it('refuses a wrong number and more than one key', async () => {
        await expect(ask('10-01', { code: KEY })).resolves.toBeNull();
        await expect(ask('../1', { code: KEY })).resolves.toBeNull();
        await expect(ask('1001', { code: [KEY, KEY] })).resolves.toBeNull();
    });

    it('gives both pages, with the key when there is one', () => {
        expect(privateAddress({ key: 'a&b', number: '1001' })).toBe(
            '/afrekenen/bestelling-ontvangen/1001/?code=a%26b',
        );
        expect(payPageAddress({ key: null, number: '1001' })).toBe(
            '/afrekenen/betalen/1001/',
        );
    });
});
