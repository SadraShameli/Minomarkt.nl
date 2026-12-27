import type { Translated } from '@minomarkt/shared/translated';
import type { Locale } from '@minomarkt/shared/values/locale';

import { arabicReceipt } from './ar.ts';
import { germanReceipt } from './de.ts';
import { englishReceipt } from './en.ts';
import { persianReceipt } from './fa.ts';
import { dutchReceipt } from './nl.ts';
import { polishReceipt } from './pl.ts';
import { turkishReceipt } from './tr.ts';
import { ukrainianReceipt } from './uk.ts';

export type ReceiptTexts = Translated<typeof dutchReceipt>;

const TEXTS: Readonly<Record<Locale, ReceiptTexts>> = {
    nl: dutchReceipt,
    en: englishReceipt,
    de: germanReceipt,
    tr: turkishReceipt,
    ar: arabicReceipt,
    fa: persianReceipt,
    pl: polishReceipt,
    uk: ukrainianReceipt,
};

export function receiptTextsIn(locale: Locale): ReceiptTexts {
    return TEXTS[locale];
}
