import { NextRequest } from 'next/server';
import { describe, expect, it, vi } from 'vitest';

import { GET } from '~/app/(site)/bestelling-ontvangen/[number]/route';

const { SITE } = vi.hoisted(() => ({ SITE: 'https://shop.example.test' }));

vi.mock('~/environment', () => ({ environment: { SITE_ADDRESS: SITE } }));

function open(number: string, query = '') {
    const request = new NextRequest(
        `http://web.internal:3000/bestelling-ontvangen/${encodeURIComponent(number)}/${query}`,
    );
    return GET(request, { params: Promise.resolve({ number }) });
}

describe('the old address of an order', () => {
    it.each([
        ['with a key', '?key=example', '?key=example'],
        ['without a key', '', ''],
        ['with an empty key', '?key=', ''],
        [
            'with other words',
            '?utm_source=mail&key=example&order=7',
            '?key=example',
        ],
        ['with a key with signs', '?key=a%26b%3D1', '?key=a%26b%3D1'],
    ])('goes on for good %s', async (_name, query, kept) => {
        const response = await open('1042', query);
        expect(response.status).toBe(308);
        expect(response.headers.get('location')).toBe(
            `${SITE}/afrekenen/order-received/1042/${kept}`,
        );
    });

    it.each(['abc', '10a', '-1', '1.5', '../account', '1'.repeat(13)])(
        'does not know the number %s',
        async (number) => {
            const response = await open(number, '?key=example');
            expect(response.status).toBe(404);
            expect(response.headers.get('location')).toBeNull();
        },
    );

    it.each(['1042', 'abc'])(
        'keeps and passes on nothing of %s',
        async (number) => {
            const { headers } = await open(number, '?key=example');
            expect(headers.get('cache-control')).toBe('no-store');
            expect(headers.get('referrer-policy')).toBe('no-referrer');
        },
    );
});
