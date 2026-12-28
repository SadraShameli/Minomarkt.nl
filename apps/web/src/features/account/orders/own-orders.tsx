'use client';

import type { Id } from '@minomarkt/shared/shapes/basics';
import type { ReactNode } from 'react';

import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { OwnList, type OwnListTexts } from '~/features/account/list/own-list';
import { useOwnList } from '~/features/account/list/use-own-list';
import { lateOrders, ownOrders } from '~/features/account/queries';
import { useLiveView } from '~/lib/query/handed-over';
import { useLoadedAhead } from '~/lib/use-idle';

const ORDERS = accountAddress(AccountSection.Orders);

interface OwnOrdersProps {
    readonly children: ReactNode;
    readonly empty: ReactNode;
    readonly fault: ReactNode;
    readonly owner: Id;
    readonly texts: OwnListTexts & { readonly pickup: string };
}

export function OwnOrders({
    children,
    empty,
    fault,
    owner,
    texts,
}: OwnOrdersProps) {
    const { answeredHere, data, shownKey } = useOwnList(
        ownOrders,
        owner,
        ORDERS,
    );
    const live = useLiveView(shownKey, data, lateOrders);
    useLoadedAhead(lateOrders.load);

    return data?.list.hasNone ? (
        empty
    ) : (
        <OwnList
            address={ORDERS}
            answeredHere={answeredHere}
            fault={fault}
            heading={<h2 />}
            list={data?.list}
            texts={texts}
        >
            {data &&
                data.orders.length > 0 &&
                (live ? (
                    <live.view.OrderRows
                        orders={live.answer.orders}
                        pickupLabel={texts.pickup}
                    />
                ) : (
                    children
                ))}
        </OwnList>
    );
}
