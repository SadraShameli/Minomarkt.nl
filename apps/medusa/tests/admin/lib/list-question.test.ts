import { describe, expect, it } from 'vitest';

import { askedOf } from '~/admin/lib/list-question';

describe('the question of a list', () => {
    it.each([
        ['', 'page=1'],
        ['offset=40', 'page=3'],
        ['offset=-20', 'page=1'],
        ['offset=wrong', 'page=1'],
        ['state=running&q=PROEF&offset=20', 'state=running&page=2&words=PROEF'],
    ])('makes of "%s" "%s"', (address, asked) => {
        expect(askedOf(new URLSearchParams(address)).toString()).toBe(asked);
    });
});
