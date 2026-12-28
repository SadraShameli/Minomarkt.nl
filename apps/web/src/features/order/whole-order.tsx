import type { ReactNode } from 'react';

import { Panels } from '~/components/page/panels';

import type { AskedOrder } from './order-address';
import { OrderCards } from './order-cards';
import { OrderOpening } from './order-opening';
import type { ShopPages } from './shop-pages';
import type { ShownOrder } from './shown-order';

export interface OrderSurroundings {
    readonly isSignedIn: boolean;
    readonly order: AskedOrder;
    readonly pages: Pick<ShopPages, 'orderUrl'>;
    readonly place: ReactNode;
}

export function WholeOrder({
    around: { isSignedIn, order, pages, place },
    shown,
}: {
    readonly around: OrderSurroundings;
    readonly shown: ShownOrder;
}) {
    return (
        <Panels>
            <OrderOpening order={order} shown={shown} />
            <OrderCards
                isSignedIn={isSignedIn}
                order={order}
                pages={pages}
                place={place}
                shown={shown}
            />
        </Panels>
    );
}
