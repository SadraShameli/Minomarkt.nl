import { describe, expect, it } from 'vitest';

import { cleanAddress } from '~/content/utilities/redirect-values';

describe('cleanAddress', () => {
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
        expect(cleanAddress(typed)).toBe(address);
    });
});
