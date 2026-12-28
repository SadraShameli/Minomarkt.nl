import { Panels } from '~/components/page/panels';

import type { AskedOrder } from './order-address';
import { OrderCards } from './order-cards';
import { OrderOpening } from './order-opening';
import type { Pictures } from './order-pictures';
import type { ShopPages } from './shop-pages';
import type { ShownOrder } from './shown-order';

export interface OrderSurroundings {
    readonly isSignedIn: boolean;
    readonly order: AskedOrder;
    readonly pages: Pick<ShopPages, 'orderUrl'>;
    readonly pictures: Pictures;
}

export function WholeOrder({
    around: { isSignedIn, order, pages, pictures },
    shown,
}: {
    readonly around: OrderSurroundings;
    readonly shown: ShownOrder;
}) {
    return (
        <Panels>
            <OrderOpening
                order={order}
                pictures={pictures.openings}
                shown={shown}
            />
            <OrderCards
                isSignedIn={isSignedIn}
                order={order}
                pages={pages}
                pictures={pictures}
                shown={shown}
            />
        </Panels>
    );
}
