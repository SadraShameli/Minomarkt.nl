import localFont from 'next/font/local';

const latin = localFont({
    adjustFontFallback: 'Arial',
    declarations: [
        {
            prop: 'unicode-range',
            value: 'U+0-FF, U+131, U+152-153, U+2BB-2BC, U+2C6, U+2DA, U+2DC, U+304, U+308, U+329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
        },
    ],
    display: 'swap',
    src: '../../../../packages/theme/fonts/gabarito-latin.woff2',
    variable: '--font-gabarito',
    weight: '500 800',
});

const latinExtended = localFont({
    adjustFontFallback: false,
    declarations: [
        {
            prop: 'unicode-range',
            value: 'U+100-2BA, U+2BD-2C5, U+2C7-2CC, U+2CE-2D7, U+2DD-2FF, U+304, U+308, U+329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF',
        },
    ],
    display: 'swap',
    preload: false,
    src: '../../../../packages/theme/fonts/gabarito-latin-ext.woff2',
    variable: '--font-gabarito-extended',
    weight: '500 800',
});

const cyrillic = localFont({
    adjustFontFallback: false,
    declarations: [
        {
            prop: 'unicode-range',
            value: 'U+301, U+400-45F, U+490-491, U+4B0-4B1, U+2116',
        },
    ],
    display: 'swap',
    preload: false,
    src: '../../../../packages/theme/fonts/rubik-cyrillic.woff2',
    variable: '--font-rubik',
    weight: '500 800',
});

const arabic = localFont({
    adjustFontFallback: false,
    declarations: [
        {
            prop: 'unicode-range',
            value: 'U+600-6FF, U+750-77F, U+200C-200E, U+FB50-FDFF, U+FE70-FE74, U+FE76-FEFC',
        },
    ],
    display: 'swap',
    preload: false,
    src: '../../../../packages/theme/fonts/baloo-bhaijaan-arabic.woff2',
    variable: '--font-baloo-bhaijaan',
    weight: '500 800',
});

export const LETTERS = [latin, latinExtended, cyrillic, arabic]
    .map(({ variable }) => variable)
    .join(' ');
