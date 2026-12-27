import type { Translated } from '@minomarkt/shared/translated';
import type { Locale } from '@minomarkt/shared/values/locale';

import { arabicMessages } from './ar';
import { germanMessages } from './de';
import { englishMessages } from './en';
import { persianMessages } from './fa';
import { dutchMessages } from './nl';
import { polishMessages } from './pl';
import { turkishMessages } from './tr';
import { ukrainianMessages } from './uk';

export type Messages = typeof dutchMessages;

export type MessagePart = keyof Messages;

const MESSAGES: Readonly<Record<Locale, Translated<Messages>>> = {
    nl: dutchMessages,
    en: englishMessages,
    de: germanMessages,
    tr: turkishMessages,
    ar: arabicMessages,
    fa: persianMessages,
    pl: polishMessages,
    uk: ukrainianMessages,
};

export function messagesIn(locale: Locale): Messages {
    return MESSAGES[locale];
}
