import { describe, expect, it } from 'vitest';

import { cleanOldAddress } from '~/content/utilities/redirect-values';

describe('cleanOldAddress', () => {
    it.each([
        ['about', '/about/'],
        ['/About/', '/about/'],
        [' /about ', '/about/'],
        ['https://example.test/about?x=1#y', '/about/'],
        ['//product//pizza', '/product/pizza/'],
        ['/caf%C3%A9/', '/café/'],
        ['/kapot%', '/kapot%/'],
        ['/kaart.pdf', '/kaart.pdf'],
        ['/', '/'],
        ['https://example.test', '/'],
        ['', '/'],
    ])('makes %o into %s', (typed, address) => {
        expect(cleanOldAddress(typed)).toBe(address);
    });
});
