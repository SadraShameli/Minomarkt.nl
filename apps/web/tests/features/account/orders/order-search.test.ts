import { OwnOrderKind } from '@minomarkt/shared/shapes/account';
import { Locale } from '@minomarkt/shared/values/locale';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { expect, it } from 'vitest';

import {
    askedOrders,
    lastOrdersPage,
    orderChoices,
    ordersListAddress,
} from '~/features/account/orders/order-search';

it('reads word, kind and page from the address', () => {
    expect(
        askedOrders({ pagina: '2', soort: 'niet-opgehaald', zoek: ' ayran ' }),
    ).toEqual({ kind: OwnOrderKind.NotPickedUp, page: 2, search: 'ayran' });
    expect(askedOrders({ pagina: 'x', soort: 'iets' })).toEqual({
        kind: null,
        page: 1,
        search: '',
    });
});

it('gives an address that can be kept', () => {
    const question = {
        kind: OwnOrderKind.PickedUp,
        page: 3,
        search: 'kip',
    };
    expect(ordersListAddress(question)).toBe(
        '/account/bestellingen/?zoek=kip&soort=opgehaald&pagina=3',
    );
    expect(ordersListAddress({})).toBe('/account/bestellingen/');
});

it('closes a kind without orders, but never the chosen one', () => {
    const choices = orderChoices(
        translatorIn(Locale.Dutch, 'account'),
        { cancelled: 0, not_picked_up: 0, open: 2, picked_up: 0 },
        { kind: OwnOrderKind.PickedUp, page: 1, search: '' },
    );
    expect(
        choices.map(({ isActive, isAvailable, label }) => [
            label,
            isActive,
            isAvailable,
        ]),
    ).toEqual([
        ['Alles', false, true],
        ['Lopend', false, true],
        ['Opgehaald', true, true],
        ['Niet opgehaald', false, false],
        ['Geannuleerd', false, false],
    ]);
});

it('knows the last page', () => {
    expect([0, 10, 11].map(lastOrdersPage)).toEqual([1, 1, 2]);
});
