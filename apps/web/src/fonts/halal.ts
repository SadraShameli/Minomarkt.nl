import localFont from 'next/font/local';

export const halalLetters = localFont({
    adjustFontFallback: false,
    declarations: [{ prop: 'unicode-range', value: 'U+627, U+62D, U+644' }],
    display: 'block',
    preload: false,
    src: '../../../../packages/theme/fonts/vazirmatn-halal.woff2',
    variable: '--font-vazirmatn',
    weight: '700',
});
