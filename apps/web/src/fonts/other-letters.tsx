import { Locale } from '@minomarkt/shared/values/locale';
import { preload } from 'react-dom';

import arabicFile from './baloo-bhaijaan-arabic.woff2';
import latinExtendedFile from './gabarito-latin-ext.woff2';
import cyrillicFile from './rubik-cyrillic.woff2';

interface Face {
    readonly family: string;
    readonly file: string;
    readonly locales: readonly Locale[];
    readonly signs: string;
}

const FACES: readonly Face[] = [
    {
        family: 'Gabarito Extended',
        file: latinExtendedFile,
        locales: [Locale.Turkish, Locale.Polish],
        signs: 'U+100-2BA, U+2BD-2C5, U+2C7-2CC, U+2CE-2D7, U+2DD-2FF, U+304, U+308, U+329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF',
    },
    {
        family: 'Rubik',
        file: cyrillicFile,
        locales: [Locale.Ukrainian],
        signs: 'U+301, U+400-45F, U+490-491, U+4B0-4B1, U+2116',
    },
    {
        family: 'Baloo Bhaijaan 2',
        file: arabicFile,
        locales: [Locale.Arabic, Locale.Persian],
        signs: 'U+600-6FF, U+750-77F, U+200C-200E, U+FB50-FDFF, U+FE70-FE74, U+FE76-FEFC',
    },
];

const RULES = FACES.map(
    ({ family, file, signs }) =>
        `@font-face{font-family:'${family}';font-display:swap;font-weight:500 800;src:url('${file}') format('woff2');unicode-range:${signs}}`,
).join('');

export function OtherLetters({ locale }: { readonly locale: Locale }) {
    for (const { file, locales } of FACES) {
        if (locales.includes(locale)) {
            preload(file, {
                as: 'font',
                crossOrigin: 'anonymous',
                type: 'font/woff2',
            });
        }
    }

    return <style>{RULES}</style>;
}
