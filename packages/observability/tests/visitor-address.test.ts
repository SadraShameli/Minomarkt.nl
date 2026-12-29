import { describe, expect, it } from 'vitest';

import {
    isTrustedHop,
    visitorAddress,
} from '../src/visitor-address.ts';

const VISITOR = '203.0.113.7';
const VISITOR_6 = '2001:db8::7';
const FORGED = '198.51.100.1';
const EDGE = '172.64.0.9';
const OTHER_EDGE = '104.16.0.9';
const EDGE_6 = '2606:4700::9';

describe('the address of a visitor', () => {
    it.each([
        ['direct', VISITOR, VISITOR],
        ['direct over IPv6', VISITOR_6, VISITOR_6],
        ['through Cloudflare over IPv4', `${VISITOR}, ${EDGE}`, VISITOR],
        ['through Cloudflare over IPv6', `${VISITOR_6}, ${EDGE_6}`, VISITOR_6],
        ['mapped into IPv6', `${VISITOR}, ::ffff:${EDGE}`, VISITOR],
        ['a forged one in front', `${FORGED}, ${VISITOR}, ${EDGE}`, VISITOR],
        ['a direct visitor who forges', `${FORGED}, ${VISITOR}`, VISITOR],
        [
            'never further than one before',
            `${FORGED}, ${OTHER_EDGE}, ${EDGE}`,
            OTHER_EDGE,
        ],
        ['only Cloudflare', EDGE, EDGE],
        ['nothing usable before Cloudflare', `unknown, ${EDGE}`, EDGE],
    ])('%s', (_case, forwarded, address) => {
        expect(visitorAddress(forwarded)).toBe(address);
    });

    it.each(['', null, undefined])('knows none: %s', (forwarded) => {
        expect(visitorAddress(forwarded)).toBeNull();
    });
});

describe('the hops that are believed', () => {
    it('are the proxy, and Cloudflare directly before it', () => {
        expect(isTrustedHop(VISITOR, 0)).toBe(true);
        expect(isTrustedHop(EDGE, 1)).toBe(true);
        expect(isTrustedHop(VISITOR, 1)).toBe(false);
        expect(isTrustedHop(EDGE, 2)).toBe(false);
    });
});
