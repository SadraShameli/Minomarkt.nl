import { DEFAULT_LOCALE, Locale } from '@minomarkt/shared/values/locale';
import { describe, expect, it } from 'vitest';

import type { DownloadRequest } from '~/features/menu-designs/board/board-state';
import { filesToMake } from '~/features/menu-designs/files/files-to-make';
import {
    FileType,
    ScreenTheme,
} from '~/features/menu-designs/format/screen-format';

import { printDesign, tvDesign } from '../board/sample-board';

const TV = tvDesign('Klassiek', '', '');
const CARD = printDesign('Kaart', 'Voorkant', 'Achterkant');
const SHEET = printDesign('Blad', '');

function filesOf(
    request: Partial<DownloadRequest>,
    locale: Locale = DEFAULT_LOCALE,
) {
    return filesToMake(
        {
            printKinds: [FileType.Pdf],
            screens: [...TV.screens, ...CARD.screens, ...SHEET.screens],
            theme: ScreenTheme.Light,
            ...request,
        },
        locale,
    ).map(({ address, name, screens }) => ({
        address,
        name,
        pages: screens.map(({ key }) => key).join(','),
    }));
}

describe('the files of a download', () => {
    it('makes a picture per TV screen and a document per design', () => {
        expect(filesOf({})).toEqual([
            {
                address:
                    '/menu-bestanden/menu-klassiek-1.png?design=klassiek&screens=1&theme=light&type=png',
                name: 'menu-klassiek-1.png',
                pages: '1',
            },
            {
                address:
                    '/menu-bestanden/menu-klassiek-2.png?design=klassiek&screens=2&theme=light&type=png',
                name: 'menu-klassiek-2.png',
                pages: '2',
            },
            {
                address:
                    '/menu-bestanden/menu-kaart.pdf?design=kaart&screens=1%2C2&theme=light&type=pdf',
                name: 'menu-kaart.pdf',
                pages: '1,2',
            },
            {
                address:
                    '/menu-bestanden/menu-blad.pdf?design=blad&screens=1&theme=light&type=pdf',
                name: 'menu-blad.pdf',
                pages: '1',
            },
        ]);
    });

    it('makes both kinds of the pages', () => {
        const names = filesOf({
            printKinds: [FileType.Pdf, FileType.Png],
            screens: CARD.screens,
        }).map(({ name }) => name);

        expect(names).toEqual([
            'menu-kaart-1.png',
            'menu-kaart-2.png',
            'menu-kaart.pdf',
        ]);
    });

    it('makes only pictures of the pages when that is asked', () => {
        const names = filesOf({
            printKinds: [FileType.Png],
            screens: SHEET.screens,
        }).map(({ name }) => name);

        expect(names).toEqual(['menu-blad-1.png']);
    });

    it('says in the name that a file is dark', () => {
        const names = filesOf({ theme: ScreenTheme.Dark }).map(
            ({ name }) => name,
        );

        expect(names).toEqual([
            'menu-klassiek-1-donker.png',
            'menu-klassiek-2-donker.png',
            'menu-kaart-donker.pdf',
            'menu-blad-donker.pdf',
        ]);
    });

    it('asks for the language of the page, also in the name', () => {
        expect(filesOf({ screens: SHEET.screens }, Locale.Persian)).toEqual([
            {
                address:
                    '/menu-bestanden/menu-blad-fa.pdf?design=blad&language=fa&screens=1&theme=light&type=pdf',
                name: 'menu-blad-fa.pdf',
                pages: '1',
            },
        ]);
    });
});
