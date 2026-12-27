import { Locale } from '@minomarkt/shared/values/locale';
import { ORDER_EXAMPLES } from '@minomarkt/web/tests/features/order/order-examples';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { describe, expect, it } from 'vitest';

import {
    titleOfNames,
    titleOfOrder,
} from '~/features/account/frame/order-title';

function namesIn(names: readonly string[], locale: Locale = Locale.Dutch) {
    return titleOfNames(translatorIn(locale, 'account'), names, locale);
}

function titleIn(
    order: Parameters<typeof titleOfOrder>[1],
    locale: Locale = Locale.Dutch,
): string {
    return titleOfOrder(translatorIn(locale, 'account'), order, locale).full;
}

describe('the title of an order', () => {
    it('joins the names', () => {
        expect(namesIn(['Kapsalon']).full).toBe('Kapsalon');
        expect(namesIn(['Kapsalon', 'Ayran']).full).toBe(
            'Kapsalon en Ayran',
        );
        expect(namesIn(['Kapsalon', 'Ayran', 'Lahmacun']).full).toBe(
            'Kapsalon, Ayran en Lahmacun',
        );
    });

    it('has a shorter text for each narrower place', () => {
        const { variants } = namesIn([
            'Kapsalon kip',
            'Pizza margherita',
            'Ayran',
        ]);
        expect(variants.map(({ text }) => text)).toEqual([
            'Kapsalon kip, Pizza margherita en Ayran',
            'Kapsalon kip en nog 2',
        ]);
        expect(variants.at(0)?.fitsUntil).toBe(9999);
        expect(variants.at(-1)?.fitsFrom).toBe(0);
        expect(variants.at(1)?.fitsUntil).toBe(variants.at(0)?.fitsFrom);
    });

    it('never shortens two names', () => {
        expect(namesIn(['Kapsalon kip', 'Ayran']).variants).toEqual([
            {
                fitsFrom: 0,
                fitsUntil: 9999,
                text: 'Kapsalon kip en Ayran',
            },
        ]);
    });

    it('names a dish once and falls back on the number', () => {
        const [example] = ORDER_EXAMPLES;
        const [line] = example?.view.lines ?? [];
        if (line === undefined) {
            throw new Error('The example has no line');
        }
        expect(titleIn({ lines: [line, line], number: '7' })).toBe(line.name);
        expect(titleIn({ lines: [], number: '7' })).toBe('Bestelling #7');
    });

    it('joins and shortens names as each language does', () => {
        const names = ['Kapsalon kip', 'Pizza margherita', 'Ayran'];
        expect(namesIn(names, Locale.German).variants.at(-1)?.text).toBe(
            'Kapsalon kip und noch 2',
        );
        expect(namesIn(['Kapsalon', 'Ayran'], Locale.Turkish).full).toBe(
            'Kapsalon ve Ayran',
        );
    });

    it('keeps an order number from left to right', () => {
        expect(titleIn({ lines: [], number: '7' }, Locale.Arabic)).toBe(
            'الطلب \u2066#7\u2069',
        );
    });
});
