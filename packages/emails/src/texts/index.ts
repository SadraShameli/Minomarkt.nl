import type { Translated } from '@minomarkt/shared/translated';
import type { Locale } from '@minomarkt/shared/values/locale';

import { arabicTexts } from './ar/index.ts';
import { germanTexts } from './de/index.ts';
import { englishTexts } from './en/index.ts';
import { persianTexts } from './fa/index.ts';
import { dutchTexts } from './nl/index.ts';
import { polishTexts } from './pl/index.ts';
import { turkishTexts } from './tr/index.ts';
import { ukrainianTexts } from './uk/index.ts';

export type Texts = typeof dutchTexts;

const TEXTS: Readonly<Record<Locale, Translated<Texts>>> = {
    nl: dutchTexts,
    en: englishTexts,
    de: germanTexts,
    tr: turkishTexts,
    ar: arabicTexts,
    fa: persianTexts,
    pl: polishTexts,
    uk: ukrainianTexts,
};

export function textsIn(locale: Locale): Texts {
    return TEXTS[locale];
}
