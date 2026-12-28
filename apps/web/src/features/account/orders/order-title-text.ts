import { conjunctionText } from '@minomarkt/shared/format';
import type { OrderView } from '@minomarkt/shared/shapes/order';
import type { Locale } from '@minomarkt/shared/values/locale';

import type { AccountTexts } from '~/features/account/account-texts';
import { orderNumberText } from '~/features/account/order-number';
import { nameList } from '~/lib/name-list';

const LINES = 2;
const LONGEST_LINE = 60;
const UNLIMITED = 9999;
const PAIR = 2;

export interface OrderTitleVariant {
    readonly fitsFrom: number;
    readonly fitsUntil: number;
    readonly text: string;
}

export interface OrderTitleText {
    readonly full: string;
    readonly variants: OrderTitleVariant[];
}

function lengthOf(text: string): number {
    return Array.from(text).length;
}

function lineCount(words: readonly number[], length: number): number {
    let lines = 1;
    let used = 0;
    for (const word of words) {
        const needed = used === 0 ? word : used + 1 + word;
        const fits = needed <= length;
        lines += fits ? 0 : 1;
        used = fits ? needed : word;
    }
    return lines;
}

function shortestLine(text: string): number {
    const words = text.split(' ').map(lengthOf);
    let length = Math.max(...words, Math.floor(lengthOf(text) / LINES));
    while (lineCount(words, length) > LINES) {
        length += 1;
    }
    return length;
}

export function titleOfNames(
    t: AccountTexts,
    names: readonly string[],
    locale: Locale,
): OrderTitleText {
    const full = conjunctionText(names, locale);
    const fewest = names.length === PAIR ? PAIR : 1;
    const variants: OrderTitleVariant[] = [];
    let fitsUntil = UNLIMITED;
    for (let shown = names.length; shown >= fewest; shown -= 1) {
        const text =
            shown === names.length
                ? full
                : t('orders.more', {
                      count: names.length - shown,
                      names: nameList(names.slice(0, shown), locale),
                  });
        const fitsFrom = shown === fewest ? 0 : shortestLine(text);
        if (fitsFrom >= fitsUntil || fitsFrom > LONGEST_LINE) {
            continue;
        }
        variants.push({ fitsFrom, fitsUntil, text });
        fitsUntil = fitsFrom;
    }
    return { full, variants };
}

export function titleOfOrder(
    t: AccountTexts,
    { lines, number }: Pick<OrderView, 'lines' | 'number'>,
    locale: Locale,
): OrderTitleText {
    const names = [...new Set(lines.map(({ name }) => name).filter(Boolean))];
    return titleOfNames(
        t,
        names.length === 0
            ? [t('orders.number', { number: orderNumberText(number, locale) })]
            : names,
        locale,
    );
}
