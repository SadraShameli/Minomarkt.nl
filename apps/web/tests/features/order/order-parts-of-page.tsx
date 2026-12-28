import { WithQuery } from '@minomarkt/web/tests/with-query';

import { PlaceCard } from '~/features/order/place-card';
import type { ShownOrder } from '~/features/order/shown-order';
import { WholeOrder } from '~/features/order/whole-order';

import { EXAMPLE_PAGES, EXAMPLE_SETTINGS } from './example-settings';

export function OrderParts({
    isSignedIn,
    shown,
}: {
    readonly isSignedIn: boolean;
    readonly shown: ShownOrder;
}) {
    return (
        <WithQuery>
            <WholeOrder
                around={{
                    isSignedIn,
                    order: { key: 'invented-key-1', number: '1001' },
                    pages: EXAMPLE_PAGES,
                    place: (
                        <PlaceCard address={EXAMPLE_SETTINGS.company.address} />
                    ),
                }}
                shown={shown}
            />
        </WithQuery>
    );
}
