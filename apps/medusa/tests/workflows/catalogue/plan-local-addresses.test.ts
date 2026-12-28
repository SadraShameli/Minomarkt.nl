import { AddressKind } from '@minomarkt/shared/values/catalogue';
import { Locale } from '@minomarkt/shared/values/locale';
import { describe, expect, it } from 'vitest';

import {
    type LocalAddressRow,
    planLocalAddresses,
} from '~/workflows/catalogue/plan-local-addresses';

const KIND = AddressKind.Ingredient;
const SALAD = { address: 'salade', id: 'salad' };
const LETTUCE = { address: 'sla', id: 'lettuce' };

function row(
    address: string,
    locale: Locale,
    values: Partial<LocalAddressRow> = {},
): LocalAddressRow {
    return {
        address,
        id: `${locale}-${address}`,
        kind: KIND,
        locale,
        thing_id: SALAD.id,
        ...values,
    };
}

function plan(
    address: string | null,
    locale: Locale,
    rows: readonly LocalAddressRow[] = [],
) {
    return planLocalAddresses(SALAD, KIND, [{ address, locale }], {
        rows,
        things: [SALAD, LETTUCE],
    });
}

const NOTHING = { made: [], refused: [], removed: [], updated: [] };

describe('the address of an ingredient in a language', () => {
    it('is made once', () => {
        const { id: _, ...made } = row('salad', Locale.English);
        expect(plan('salad', Locale.English)).toEqual({
            ...NOTHING,
            made: [made],
        });
        const rows = [row('salad', Locale.English)];
        expect(plan('salad', Locale.English, rows)).toEqual(NOTHING);
    });

    it('is not kept when it is the Dutch one', () => {
        expect(plan('salade', Locale.German)).toEqual(NOTHING);
    });

    it('takes the place of the one before', () => {
        const first = row('salad', Locale.English);
        expect(plan('mixed-salad', Locale.English, [first])).toEqual({
            ...NOTHING,
            updated: [{ ...first, address: 'mixed-salad' }],
        });
    });

    it('goes away when it is emptied', () => {
        const first = row('salad', Locale.English);
        expect(plan(null, Locale.English, [first])).toEqual({
            ...NOTHING,
            removed: [first],
        });
    });

    it.each([
        ['the Dutch address of another', 'sla', []],
        [
            'that of another in any language',
            'salata',
            [row('salata', Locale.Polish, { thing_id: LETTUCE.id })],
        ],
    ])('is refused when it is %s', (_name, address, rows) => {
        expect(plan(address, Locale.Turkish, rows)).toEqual({
            ...NOTHING,
            refused: [Locale.Turkish],
        });
    });

    it('can be that of something that is gone', () => {
        const left = row('salata', Locale.Turkish, { thing_id: 'removed' });
        const { id: _, ...made } = row('salata', Locale.Turkish);
        expect(plan('salata', Locale.Turkish, [left])).toEqual({
            ...NOTHING,
            made: [made],
            removed: [left],
        });
    });
});
