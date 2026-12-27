import type { SearchParams } from 'nuqs/server';
import { describe, expect, it } from 'vitest';

import {
    payPageAddress,
    privateAddress,
    readAskedOrder,
} from '~/features/order/order-address';

const KEY = 'invented-key-1';

function ask(
    number: string,
    words: SearchParams = {},
) {
    return readAskedOrder({
        params: Promise.resolve({ number }),
        searchParams: Promise.resolve(words),
    });
}

describe('the address of an order', () => {
    it('reads the number and the key, and nothing else', async () => {
        await expect(
            ask('1001', { key: KEY, pay_for_order: 'true' }),
        ).resolves.toEqual({ key: KEY, number: '1001' });
    });

    it('takes a missing or empty key as no key', async () => {
        const without = { key: null, number: '1001' };
        await expect(ask('1001')).resolves.toEqual(without);
        await expect(ask('1001', { key: '' })).resolves.toEqual(without);
    });

    it('refuses a wrong number and more than one key', async () => {
        await expect(ask('10-01', { key: KEY })).resolves.toBeNull();
        await expect(ask('../1', { key: KEY })).resolves.toBeNull();
        await expect(ask('1001', { key: [KEY, KEY] })).resolves.toBeNull();
    });

    it('gives both pages, with the key when there is one', () => {
        expect(privateAddress({ key: 'a&b', number: '1001' })).toBe(
            '/afrekenen/order-received/1001/?key=a%26b',
        );
        expect(payPageAddress({ key: null, number: '1001' })).toBe(
            '/afrekenen/order-pay/1001/',
        );
    });
});
