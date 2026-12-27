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
        is_current: true,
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

const NOTHING = { made: [], refused: [], updated: [] };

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

    it('stays known after a change, and can come back', () => {
        const first = row('salad', Locale.English);
        const changed = plan('mixed-salad', Locale.English, [first]);
        expect(changed.updated).toEqual([{ ...first, is_current: false }]);
        expect(changed.made).toHaveLength(1);
        const second = row('mixed-salad', Locale.English);
        const back = plan('salad', Locale.English, [
            { ...first, is_current: false },
            second,
        ]);
        expect(back.made).toEqual([]);
        expect(back.updated).toEqual([
            { ...second, is_current: false },
            first,
        ]);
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

    it.each([
        ['has another one now', { is_current: false, thing_id: LETTUCE.id }],
        ['is gone', { thing_id: 'removed' }],
    ])('can be that of another that %s', (_name, values) => {
        const known = row('salata', Locale.Turkish, values);
        expect(plan('salata', Locale.Turkish, [known]).updated).toEqual([
            { ...known, is_current: true, thing_id: SALAD.id },
        ]);
    });
});
