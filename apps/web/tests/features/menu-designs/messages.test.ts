import { flatTexts } from '@minomarkt/shared/tests/message-checks';
import { DEFAULT_LOCALE, LOCALES } from '@minomarkt/shared/values/locale';
import { expect, it } from 'vitest';

import { type Messages, messagesIn } from '~/lib/i18n/messages';

const OTHERS = LOCALES.filter((locale) => locale !== DEFAULT_LOCALE);
const SAME_IN_MORE = new Set([
    '{choice} + {amount}',
    '{count} {kind}',
    '{first} & {last}',
    '{first}, {second} & {last}',
    '{screens}: {reason}',
    '1920 × 1080',
    '<part>{count},</part> <part>{size}</part>',
    '100% halal',
    'Adres',
    'Alles ({count})',
    'Catering',
    'Dönerbox',
    'Download {count}',
    'QR · Thuisbezorgd',
    'Spareribs',
    'Tri-fold A4',
    'Stoppen',
    'grill.',
]);
const DUTCH_WORD =
    /\b(?:afhalen|bezorgen|een|gerechten|het|menukaart|naar|niet|schermen?|van|voor)\b/iu;

function textsOf({ menuBoard, menuSheets, menuStarts }: Messages) {
    return flatTexts({ menuBoard, menuSheets, menuStarts });
}

it.each(OTHERS)(
    'Menu TV and the designs have no Dutch text in %s',
    (locale) => {
        const dutch = new Map(textsOf(messagesIn(DEFAULT_LOCALE)));
        const left = textsOf(messagesIn(locale)).filter(
            ([key, text]) =>
                DUTCH_WORD.test(text) ||
                (dutch.get(key) === text && !SAME_IN_MORE.has(text)),
        );
        expect(left).toEqual([]);
    },
);
