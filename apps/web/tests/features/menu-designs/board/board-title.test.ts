import { Locale } from '@minomarkt/shared/values/locale';
import { describe, expect, it } from 'vitest';

import { withBoardTitle } from '~/features/menu-designs/board/board-title';

const PAGE = {
    searchTitle: 'Menu TV voor Google',
    title: 'Menu TV',
    titleLanguages: [Locale.German],
};

describe('the title of the page with the menu board', () => {
    it.each([Locale.Dutch, Locale.German])(
        'is that of the owner in %s',
        (locale) => {
            expect(withBoardTitle(PAGE, locale, 'Usual')).toBe(PAGE);
        },
    );

    it('is the usual one in a language without a title', () => {
        expect(withBoardTitle(PAGE, Locale.Persian, 'Usual')).toMatchObject({
            searchTitle: '',
            title: 'Usual',
        });
    });
});
