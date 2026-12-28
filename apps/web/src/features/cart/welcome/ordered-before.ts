'use server';

import { OwnOrderKind } from '@minomarkt/shared/shapes/account';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import { PayState } from '@minomarkt/shared/values/order';

import { readSession } from '~/server/session';
import { readOwnOrders } from '~/server/shop';

export async function hasOrderedBefore(): Promise<boolean> {
    if ((await readSession()) === null) {
        return false;
    }
    const own = await readOwnOrders({ kind: null, page: 1, search: '' });
    return (
        !isProblem(own) &&
        (own.perKind[OwnOrderKind.PickedUp] > 0 ||
            own.orders.some(({ payState }) => payState !== PayState.ToPay))
    );
}
