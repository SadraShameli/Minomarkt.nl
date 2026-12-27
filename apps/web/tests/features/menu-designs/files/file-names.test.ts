import { Locale } from '@minomarkt/shared/values/locale';
import { describe, expect, it } from 'vitest';

import {
    designPagePath,
    PageFaultKind,
    PageQuestion,
    readFault,
    writeFault,
} from '~/features/menu-designs/files/design-page';
import { menuFileName } from '~/features/menu-designs/files/file-names';
import {
    FileType,
    ScreenTheme,
} from '~/features/menu-designs/format/screen-format';

describe('the name of a menu file', () => {
    it.each([
        [
            'menu-tri-fold-a4-donker.pdf',
            {
                address: 'tri-fold-a4',
                locale: Locale.Dutch,
                screens: ['buitenkant', 'binnenkant'],
                theme: ScreenTheme.Dark,
                type: FileType.Pdf,
            },
        ],
        [
            'menu-tv-klassiek-2.png',
            {
                address: 'tv-klassiek',
                locale: Locale.Dutch,
                screens: ['2'],
                theme: ScreenTheme.Light,
                type: FileType.Png,
            },
        ],
        [
            'menu-tv-creme-grill-donker.png',
            {
                address: 'tv-creme',
                locale: Locale.Dutch,
                screens: ['grill'],
                theme: ScreenTheme.Dark,
                type: FileType.Png,
            },
        ],
        [
            'menu-creme-speciale-pizzas-fa.png',
            {
                address: 'creme',
                locale: Locale.Persian,
                screens: ['speciale-pizzas'],
                theme: ScreenTheme.Light,
                type: FileType.Png,
            },
        ],
    ])('is %s', (name, file) => {
        expect(menuFileName(file)).toBe(name);
    });
});

describe('the address of the page that becomes a file', () => {
    const file = {
        address: 'tri-fold-a4',
        locale: Locale.Dutch,
        screens: ['buitenkant', 'meer-1'],
        theme: ScreenTheme.Dark,
        type: FileType.Pdf,
    };

    it('holds screens and theme', () => {
        const question = 'screens=buitenkant%2Cmeer-1&theme=dark';
        expect(designPagePath(file)).toBe(
            `/menu-scherm/nl/tri-fold-a4?${question}`,
        );
        expect(
            PageQuestion.parse(
                Object.fromEntries(new URLSearchParams(question)),
            ),
        ).toEqual({ screens: file.screens, theme: file.theme });
    });

    it('has the language in it, except Dutch', () => {
        expect(designPagePath({ ...file, locale: Locale.Persian })).toBe(
            '/menu-scherm/fa/tri-fold-a4?screens=buitenkant%2Cmeer-1&theme=dark',
        );
    });

    it.each([{}, { screens: '', theme: 'dark' }, { screens: '1', theme: 'x' }])(
        'is refused with %o',
        (question) => {
            expect(PageQuestion.safeParse(question).success).toBe(false);
        },
    );
});

describe('the fault of a page', () => {
    it('comes back as it was written', () => {
        const fault = { kind: PageFaultKind.Photo, name: 'Pizza: extra' };
        expect(readFault(writeFault(fault))).toEqual(fault);
    });

    it('is nothing for another text', () => {
        expect(readFault('The site answered 500')).toBeNull();
    });
});
