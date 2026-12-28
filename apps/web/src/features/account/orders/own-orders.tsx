'use client';

import type { Id } from '@minomarkt/shared/shapes/basics';
import type { ReactNode } from 'react';

import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { OwnList, type OwnListTexts } from '~/features/account/list/own-list';
import { useOwnList } from '~/features/account/list/use-own-list';
import { ownOrders } from '~/features/account/queries';

import { OrderCard } from './order-card';

const ORDERS = accountAddress(AccountSection.Orders);

interface OwnOrdersProps {
    readonly empty: ReactNode;
    readonly fault: ReactNode;
    readonly owner: Id;
    readonly texts: OwnListTexts & { readonly pickup: string };
}

export function OwnOrders({ empty, fault, owner, texts }: OwnOrdersProps) {
    const { answeredHere, data } = useOwnList(ownOrders, owner, ORDERS);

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
            {data && data.orders.length > 0 && (
                <ul className="grid min-h-(--list-lowest) content-start gap-space-11-12">
                    {data.orders.map((order) => (
                        <OrderCard
                            key={order.number}
                            order={order}
                            pickupLabel={texts.pickup}
                        />
                    ))}
                </ul>
            )}
        </OwnList>
    );
}
