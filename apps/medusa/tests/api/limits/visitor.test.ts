import type { MedusaRequest } from '@medusajs/framework/http';
import { LimitName } from '@minomarkt/shared/limits';
import { describe, expect, it, vi } from 'vitest';

import { hasSiteKey, readVisitor } from '~/api/limits/visitor';

const SITE_KEY = 'invented-site-key-with-enough-characters';

vi.mock('~/environment', () => ({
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

describe('hasSiteKey', () => {
    it('accepts only the right key', () => {
        expect(hasSiteKey(ask({ 'x-site-key': SITE_KEY }))).toBe(true);
        expect(hasSiteKey(ask({ 'x-site-key': `${SITE_KEY}x` }))).toBe(false);
        expect(hasSiteKey(ask({ 'x-site-key': '' }))).toBe(false);
        expect(hasSiteKey(ask({}))).toBe(false);
    });
});

describe('readVisitor', () => {
    const read = (request: MedusaRequest, address: string) =>
        readVisitor(request, address, LimitName.LoginIp);
    const visitor = { 'x-visitor-ip': '192.0.2.1' };

    it('believes the site', () => {
        const request = ask({ ...visitor, 'x-site-key': SITE_KEY });
        expect(read(request, '/store/shop/cart')).toBe('192.0.2.1');
    });

    it.each<Readonly<Record<string, string>>>([
        {},
        { 'x-site-key': 'made up' },
    ])('does not believe a made-up visitor', (key) => {
        const request = ask({ ...visitor, ...key });
        expect(read(request, '/store/shop/cart')).toBeNull();
        expect(read(request, '/auth/user/emailpass')).toBe('198.51.100.7');
    });

    it('knows no visitor when the site names none', () => {
        const request = ask({ 'x-site-key': SITE_KEY });
        expect(read(request, '/store/shop/menu')).toBeNull();
    });
});
