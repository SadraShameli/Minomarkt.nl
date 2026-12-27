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
    src: './gabarito-latin.woff2',
    variable: '--font-gabarito',
    weight: '500 800',
});

export const LETTERS = latin.variable;
