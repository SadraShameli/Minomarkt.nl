import type { MedusaRequest } from '@medusajs/framework/http';
import { describe, expect, it, vi } from 'vitest';

import {
    hasSiteKey,
    readVisitor,
    visitorOf,
} from '../../../src/api/limits/visitor.ts';

const SITE_KEY = 'invented-site-key-with-enough-characters';

vi.mock('../../../src/environment.ts', () => ({
    readEnvironment: () => ({ SITE_KEY }),
}));

function ask(
    headers: Readonly<Record<string, string>>,
    ip = '198.51.100.7',
): MedusaRequest {
    return {
        get: (name: string) => headers[name],
        ip,
    } as unknown as MedusaRequest;
}

describe('visitorOf', () => {
    it.each([
        ['192.0.2.1', '192.0.2.1'],
        ['::ffff:192.0.2.1', '192.0.2.1'],
        ['::FFFF:c000:0201', '192.0.2.1'],
        ['2001:db8:1:2:3:4:5:6', '2001:db8:1:2::'],
        ['2001:0db8:0001:0002::1', '2001:db8:1:2::'],
        ['2001:db8::1', '2001:db8:0:0::'],
        ['fe80::1%eth0', 'fe80:0:0:0::'],
        ['::1', '0:0:0:0::'],
    ])('reads %s as %s', (address, visitor) => {
        expect(visitorOf(address)).toBe(visitor);
    });

    it.each(['', 'unknown', '192.0.2.1, 192.0.2.2', '192.0.2.256', '1:2:3'])(
        'knows no visitor in "%s"',
        (address) => {
            expect(visitorOf(address)).toBeNull();
        },
    );
});

describe('hasSiteKey', () => {
    it('accepts only the right key', () => {
        expect(hasSiteKey(ask({ 'x-site-key': SITE_KEY }))).toBe(true);
        expect(hasSiteKey(ask({ 'x-site-key': `${SITE_KEY}x` }))).toBe(false);
        expect(hasSiteKey(ask({ 'x-site-key': '' }))).toBe(false);
        expect(hasSiteKey(ask({}))).toBe(false);
    });
});

describe('readVisitor', () => {
    const visitor = { 'x-visitor-ip': '192.0.2.1' };

    it('believes the site', () => {
        const request = ask({ ...visitor, 'x-site-key': SITE_KEY });
        expect(readVisitor(request, '/store/shop/cart')).toBe('192.0.2.1');
    });

    it.each([{}, { 'x-site-key': 'made up' }])(
        'does not believe a made-up visitor',
        (key) => {
            const request = ask({ ...visitor, ...key });
            expect(readVisitor(request, '/store/shop/cart')).toBeNull();
            expect(readVisitor(request, '/auth/user/emailpass')).toBe(
                '198.51.100.7',
            );
        },
    );

    it('knows no visitor when the site names none', () => {
        const request = ask({ 'x-site-key': SITE_KEY });
        expect(readVisitor(request, '/store/shop/menu')).toBeNull();
    });
});
