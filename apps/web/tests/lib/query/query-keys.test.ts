import { expect, it } from 'vitest';

import { KeyOwner, queryKeys } from '~/lib/query/query-keys';

it('asks the same dishes with one key, in every order', () => {
    expect(queryKeys.menuNow(['b', 'a', 'b'])).toEqual(
        queryKeys.menuNow(['a', 'b']),
    );
});

it('finds every question for price and stock by one start', () => {
    expect(queryKeys.menuNow(['a']).slice(0, 2)).toEqual(
        queryKeys.everyMenuNow,
    );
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
        queryKeys.menuNow(['a']),
        queryKeys.packageWindow('feest', 'nl'),
    ]) {
        expect(owner).toBe(KeyOwner.Everybody);
    }
});
