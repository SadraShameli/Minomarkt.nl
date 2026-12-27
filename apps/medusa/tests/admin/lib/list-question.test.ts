import { describe, expect, it } from 'vitest';

import { askedOf } from '~/admin/lib/list-question';

describe('the question of a list', () => {
    it.each([
        ['', 'page=1&words='],
        ['offset=40', 'page=3&words='],
        ['offset=-20', 'page=1&words='],
        ['offset=wrong', 'page=1&words='],
        ['page=4&words=PROEF', 'page=1&words='],
        ['state=running&q=PROEF&offset=20', 'state=running&page=2&words=PROEF'],
    ])('makes of "%s" "%s"', (address, asked) => {
        expect(askedOf(new URLSearchParams(address)).toString()).toBe(asked);
    });
});
