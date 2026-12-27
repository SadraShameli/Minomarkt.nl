import { PointsKind } from '@minomarkt/shared/values/order';
import { expect, it } from 'vitest';

import {
    askedPoints,
    lastPage,
    pointsListAddress,
} from '~/features/account/points/points-list';

it('reads kind and page from the address', () => {
    expect(askedPoints({ pagina: '3', soort: 'ingewisseld' })).toEqual({
        kind: PointsKind.Redeemed,
        page: 3,
    });
    expect(askedPoints({ pagina: '-1', soort: 'iets' })).toEqual({
        kind: null,
        page: 1,
    });
    expect(askedPoints({})).toEqual({ kind: null, page: 1 });
});

it('keeps an address short', () => {
    expect(pointsListAddress({ kind: null, page: 1 })).toBe(
        '/account/loyaliteit/',
    );
    expect(pointsListAddress({ kind: PointsKind.Earned, page: 2 })).toBe(
        '/account/loyaliteit/?soort=gespaard&pagina=2',
    );
});

it('knows the last page', () => {
    expect([0, 10, 11].map(lastPage)).toEqual([1, 1, 2]);
});
