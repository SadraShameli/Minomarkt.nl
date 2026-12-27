import {
    DEFAULT_LOCALE,
    Locale,
} from '@minomarkt/shared/values/locale';

import { DrawingName } from '~/components/drawings/names';

type Words = Readonly<
    Record<'coin' | 'coins' | 'moment' | 'warm', readonly string[]>
>;

const WORDS: Readonly<Record<Locale, Words>> = {
    [Locale.Dutch]: {
        coin: ['punten'],
        coins: ['servicekosten'],
        moment: ['afhaaltijd'],
        warm: ['warm'],
    },
    [Locale.English]: {
        coin: ['points'],
        coins: ['service fee'],
        moment: ['pickup time'],
        warm: ['warm', 'hot'],
    },
    [Locale.German]: {
        coin: ['punkte'],
        coins: ['servicegebühr'],
        moment: ['abholzeit'],
        warm: ['warm'],
    },
    [Locale.Turkish]: {
        coin: ['puan'],
        coins: ['servis ücret'],
        moment: ['teslim alma'],
        warm: ['sıcak'],
    },
    [Locale.Arabic]: {
        coin: ['نقاط'],
        coins: ['رسوم'],
        moment: ['وقت الاستلام'],
        warm: ['ساخن', 'دافئ'],
    },
    [Locale.Persian]: {
        coin: ['امتیاز'],
        coins: ['هزینه خدمات'],
        moment: ['زمان تحویل'],
        warm: ['گرم', 'داغ'],
    },
    [Locale.Polish]: {
        coin: ['punkty'],
        coins: ['opłaty serwisow', 'opłat serwisow'],
        moment: ['godzin'],
        warm: ['ciepł', 'gorąc'],
    },
    [Locale.Ukrainian]: {
        coin: ['бали'],
        coins: ['сервісн'],
        moment: ['час самовивозу'],
        warm: ['тепл', 'гаряч'],
    },
};

const DRAWINGS = [
    ['coins', DrawingName.Coins],
    ['moment', DrawingName.Calendar],
    ['warm', DrawingName.Cloche],
    ['coin', DrawingName.Coin],
] as const;

export function drawingOfBenefit(
    benefit: string,
    locale: Locale,
): DrawingName | null {
    const text = benefit.toLocaleLowerCase(locale);
    const found = DRAWINGS.find(([name]) =>
        [...WORDS[locale][name], ...WORDS[DEFAULT_LOCALE][name]].some((word) =>
            text.includes(word),
        ),
    );
    return found?.[1] ?? null;
}
