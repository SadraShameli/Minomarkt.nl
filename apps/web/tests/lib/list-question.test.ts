import { describe, expect, it } from 'vitest';

import { shownPath } from '~/lib/inside-paths';
import {
    isSameForEverybody,
    listQuestion,
    parametersOf,
    searchOf,
} from '~/lib/list-question';

describe('the question to a list', () => {
    it('is only there when the list knows a part of it', () => {
        expect(listQuestion('?utm_source=a')).toBe('');
        expect(listQuestion('')).toBe('');
        expect(listQuestion('?utm_source=a&pagina=2')).toBe(
            'utm_source=a&pagina=2',
        );
    });

    it('is kept for everybody without a word and without strange parts', () => {
        expect(isSameForEverybody('pagina=2&kenmerk=pittig')).toBe(true);
        expect(isSameForEverybody('zoek=kip')).toBe(false);
        expect(isSameForEverybody('pagina=2&gclid=a')).toBe(false);
    });

    it('comes back as it was', () => {
        const question = 'kenmerk=a&kenmerk=b&zoek=k%26p';
        expect(parametersOf(question)).toEqual({
            kenmerk: ['a', 'b'],
            zoek: 'k&p',
        });
        expect(searchOf(parametersOf(question))).toBe(question);
    });
});

it.each([
    ['/~list/pagina%3D2/pakketten/', '/pakketten/'],
    ['/~list/pagina%3D2/~order/producten/', '/producten/'],
    ['/~list/pagina%3D2/~place/categorie/pizza/', '/categorie/pizza/'],
    ['/~visit/hallo/', '/hallo/'],
    ['/~order/producten/', '/producten/'],
    ['/menu/', '/menu/'],
])('shows %s as %s', (inside, shown) => {
    expect(shownPath(inside)).toBe(shown);
});
