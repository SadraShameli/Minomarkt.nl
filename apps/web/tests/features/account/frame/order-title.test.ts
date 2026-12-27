import { ORDER_EXAMPLES } from '@minomarkt/web/tests/features/order/order-examples';
import { describe, expect, it } from 'vitest';

import {
    titleOfNames,
    titleOfOrder,
} from '~/features/account/frame/order-title';

describe('the title of an order', () => {
    it('joins the names', () => {
        expect(titleOfNames(['Kapsalon']).full).toBe('Kapsalon');
        expect(titleOfNames(['Kapsalon', 'Ayran']).full).toBe(
            'Kapsalon en Ayran',
        );
        expect(titleOfNames(['Kapsalon', 'Ayran', 'Lahmacun']).full).toBe(
            'Kapsalon, Ayran en Lahmacun',
        );
    });

    it('has a shorter text for each narrower place', () => {
        const { variants } = titleOfNames([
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
        expect(titleOfNames(['Kapsalon kip', 'Ayran']).variants).toEqual([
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
        expect(titleOfOrder({ lines: [line, line], number: '7' }).full).toBe(
            line.name,
        );
        expect(titleOfOrder({ lines: [], number: '7' }).full).toBe(
            'Bestelling #7',
        );
    });
});
