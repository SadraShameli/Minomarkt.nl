import { words } from '@minomarkt/shared/address-words';
import { DEFAULT_LOCALE, type Locale } from '@minomarkt/shared/values/locale';

import {
    FileType,
    ScreenTheme,
} from '~/features/menu-designs/format/screen-format';

import type { AskedPage } from './design-page';

export interface MenuFile extends AskedPage {
    readonly type: FileType;
}

const DARK = 'donker';
const FILE_WORDS = [
    words(DARK, 'dark', 'dunkel', 'koyu', 'ciemne'),
    words('voorkant', 'front', 'vorderseite', 'on-yuz', 'przod'),
    words('achterkant', 'back', 'rueckseite', 'arka-yuz', 'tyl'),
    words(
        'buitenkant',
        'outside',
        'aussenseite',
        'dis-yuz',
        'strona-zewnetrzna',
    ),
    words('binnenkant', 'inside', 'innenseite', 'ic-yuz', 'srodek'),
    words(
        'speciale-pizzas',
        'special-pizzas',
        'spezialpizzen',
        'ozel-pizzalar',
        'pizze-specjalne',
    ),
    words('scherm', 'screen', 'bildschirm', 'ekran', 'ekran'),
];

function inWords(part: string, locale: Locale): string {
    return part.replace(
        /^[a-z]+(?:-[a-z]+)*/,
        (word) => FILE_WORDS.find(({ nl }) => nl === word)?.[locale] ?? word,
    );
}

export function menuFileName({
    address,
    locale,
    screens,
    theme,
    type,
}: MenuFile): string {
    const parts = [
        'menu',
        address,
        ...(type === FileType.Png
            ? screens.map((screen) => inWords(screen, locale))
            : []),
        ...(theme === ScreenTheme.Dark ? [inWords(DARK, locale)] : []),
        ...(locale === DEFAULT_LOCALE ? [] : [locale]),
    ];
    return `${parts.join('-')}.${type}`;
}
