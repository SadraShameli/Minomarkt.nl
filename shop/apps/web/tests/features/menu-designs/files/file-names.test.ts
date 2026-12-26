import { describe, expect, it } from 'vitest';

import {
    designPagePath,
    PageFaultKind,
    PageQuestion,
    readFault,
    writeFault,
} from '~/features/menu-designs/files/design-page';
import {
    findMenuFile,
    type KnownDesign,
    menuFileAddress,
    menuFileName,
} from '~/features/menu-designs/files/file-names';
import { FileType } from '~/features/menu-designs/format/file-type';
import { ScreenTheme } from '~/features/menu-designs/format/screen-format';

const DESIGNS: readonly KnownDesign[] = [
    { address: 'tv-klassiek', isPrinted: false, screens: null },
    {
        address: 'tv-creme',
        isPrinted: false,
        screens: ['speciale-pizzas', 'extra-1'],
    },
    {
        address: 'tri-fold-a4',
        isPrinted: true,
        screens: ['buitenkant', 'binnenkant', 'meer-1'],
    },
    { address: 'tri-fold', isPrinted: true, screens: ['a4', 'binnenkant'] },
];

function find(
    name: string,
    screens: readonly string[] | null = null,
    theme: ScreenTheme | null = null,
) {
    return findMenuFile({ name, screens, theme }, DESIGNS);
}

describe('the name of a menu file', () => {
    it('is found again for every design, screen, kind and theme', () => {
        for (const { address, isPrinted, screens } of DESIGNS) {
            for (const theme of Object.values(ScreenTheme)) {
                for (const screen of screens ?? ['1', '12']) {
                    const types = isPrinted
                        ? Object.values(FileType)
                        : [FileType.Png];
                    for (const type of types) {
                        const name = menuFileName({
                            address,
                            screen,
                            theme,
                            type,
                        });
                        const file = { address, screens: [screen], theme, type };
                        expect(find(name), name).toEqual(file);
                        expect(find(name, [screen], theme), name).toEqual(
                            file,
                        );
                    }
                }
            }
        }
    });

    it('is the one of today', () => {
        expect(
            menuFileName({
                address: 'tri-fold-a4',
                screen: null,
                theme: ScreenTheme.Dark,
                type: FileType.Pdf,
            }),
        ).toBe('menu-tri-fold-a4-donker.pdf');
        expect(
            menuFileName({
                address: 'tv-klassiek',
                screen: '2',
                theme: ScreenTheme.Light,
                type: FileType.Png,
            }),
        ).toBe('menu-tv-klassiek-2.png');
    });

    it('of a whole design holds all pages, or the asked ones in order', () => {
        const name = 'menu-tri-fold-a4.pdf';
        expect(find(name)?.screens).toEqual([
            'buitenkant',
            'binnenkant',
            'meer-1',
        ]);
        expect(find(name, ['meer-1', 'buitenkant'])?.screens).toEqual([
            'buitenkant',
            'meer-1',
        ]);
    });

    it.each([
        ['menu-tv-creme.png'],
        ['menu-tv-creme.pdf'],
        ['menu-tv-creme-snacks.png'],
        ['menu-tv-creme-extra-1.pdf'],
        ['menu-tv-klassiek-0.png'],
        ['menu-tv-klassiek-100.png'],
        ['menu-tv-klassiek-1.pdf'],
        ['menu-tri-fold-a4.png'],
        ['menu-tri-fold-a4-buitenkant.jpg'],
        ['menu-verzonnen-1.png'],
        ['../menu-tv-klassiek-1.png'],
        [''],
    ])('%s is made up', (name) => {
        expect(find(name)).toBeNull();
    });

    it('fits what is asked with it', () => {
        expect(find('menu-tri-fold-a4.pdf', ['verzonnen'])).toBeNull();
        expect(find('menu-tv-creme-extra-1.png', ['snacks'])).toBeNull();
        expect(
            find('menu-tv-creme-extra-1.png', null, ScreenTheme.Dark),
        ).toBeNull();
        expect(
            find('menu-tv-creme-extra-1-donker.png', null, ScreenTheme.Light),
        ).toBeNull();
    });
});

describe('the addresses of a menu file', () => {
    const file = {
        address: 'tri-fold-a4',
        screens: ['buitenkant', 'meer-1'],
        theme: ScreenTheme.Dark,
        type: FileType.Pdf,
    };

    it('hold screens and theme', () => {
        const question = 'screens=buitenkant%2Cmeer-1&theme=dark';
        expect(menuFileAddress('menu-tri-fold-a4-donker.pdf', file)).toBe(
            `/menu-bestanden/menu-tri-fold-a4-donker.pdf?${question}`,
        );
        expect(designPagePath(file)).toBe(
            `/internal/menu-designs/tri-fold-a4?${question}`,
        );
        expect(
            PageQuestion.parse(
                Object.fromEntries(new URLSearchParams(question)),
            ),
        ).toEqual({ screens: file.screens, theme: file.theme });
    });

    it.each([{}, { screens: '', theme: 'dark' }, { screens: '1', theme: 'x' }])(
        'refuse %o',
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
