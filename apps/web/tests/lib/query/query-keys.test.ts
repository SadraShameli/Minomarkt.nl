import { expect, it } from 'vitest';

import { KeyOwner, queryKeys } from '~/lib/query/query-keys';

it('asks the same dishes with one key, in every order', () => {
    expect(queryKeys.itemsNow(['b', 'a', 'b'])).toEqual(
        queryKeys.itemsNow(['a', 'b']),
    );
});

it('finds every question for price and stock by one start', () => {
    for (const key of [queryKeys.itemsNow(['a']), queryKeys.menuNow]) {
        expect(key.slice(0, 2)).toEqual(queryKeys.present);
    }
});

it('keeps the words of two languages apart', () => {
    expect(queryKeys.dishWindow('kapsalon', 'nl')).not.toEqual(
        queryKeys.dishWindow('kapsalon', 'fa'),
    );
    expect(queryKeys.packageWindow('feest', 'nl')).not.toEqual(
        queryKeys.packageWindow('feest', 'de'),
    );
});

it('says of every question whose answer it is', () => {
    for (const [owner] of [
        queryKeys.dishWindow('kapsalon', 'nl'),
        queryKeys.itemsNow(['a']),
        queryKeys.menuNow,
        queryKeys.packageWindow('feest', 'nl'),
    ]) {
        expect(owner).toBe(KeyOwner.Everybody);
    }
});

it('keeps the cart and the checkout apart from what everybody sees', () => {
    for (const key of [
        queryKeys.cart('nl'),
        queryKeys.cartChange('nl'),
        queryKeys.checkout('nl'),
    ]) {
        expect(key[0]).toBe(KeyOwner.Visitor);
        expect(key.at(-1)).toBe('nl');
    }
});
