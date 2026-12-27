import type { Locale } from '@minomarkt/shared/values/locale';

import type { Messages } from './messages';
import { faults as arabic } from './messages/ar/faults';
import { faults as german } from './messages/de/faults';
import { faults as english } from './messages/en/faults';
import { faults as persian } from './messages/fa/faults';
import { faults as dutch } from './messages/nl/faults';
import { faults as polish } from './messages/pl/faults';
import { faults as turkish } from './messages/tr/faults';
import { faults as ukrainian } from './messages/uk/faults';

const FAULTS: Readonly<Record<Locale, Messages['faults']>> = {
    nl: dutch,
    en: english,
    de: german,
    tr: turkish,
    ar: arabic,
    fa: persian,
    pl: polish,
    uk: ukrainian,
};

export function faultsIn(locale: Locale): Messages['faults'] {
    return FAULTS[locale];
}
