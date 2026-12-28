import { WithQuery } from '@minomarkt/web/tests/with-query';

import { OrderCards } from '~/features/order/order-cards';
import { OrderOpening } from '~/features/order/order-opening';
import { PicturesOfPage } from '~/features/order/server-pictures';
import type { ShownOrder } from '~/features/order/shown-order';

import { EXAMPLE_PAGES, EXAMPLE_SETTINGS } from './example-settings';

const ORDER = { key: 'invented-key-1', number: '1001' };

export function OrderParts({
    isSignedIn,
    shown,
}: {
    readonly isSignedIn: boolean;
    readonly shown: ShownOrder;
}) {
    return (
        <WithQuery>
            <PicturesOfPage address={EXAMPLE_SETTINGS.company.address}>
                <OrderOpening order={ORDER} shown={shown} />
                <OrderCards
                    isSignedIn={isSignedIn}
                    order={ORDER}
                    pages={EXAMPLE_PAGES}
                    shown={shown}
                />
            </PicturesOfPage>
        </WithQuery>
    );
}
