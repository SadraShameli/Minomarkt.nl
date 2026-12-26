import type { OwnOrdersQuestion } from '@minomarkt/shared/shapes/account';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Metadata } from 'next';

import { AccountOutOfReach } from '~/features/account/frame/out-of-reach';
import {
    type KnownCustomer,
    SignedIn,
} from '~/features/account/frame/signed-in';
import { OrderList } from '~/features/account/orders/order-list';
import {
    askedOrders,
    ordersListAddress,
} from '~/features/account/orders/order-search';
import { aroundCustomer } from '~/features/account/orders/order-summary';
import { readShownOrders } from '~/features/account/server/own-orders';

export const metadata: Metadata = { title: 'Mijn bestellingen' };

interface OrdersPageProps {
    readonly searchParams: Promise<
        Readonly<Record<string, string | string[] | undefined>>
    >;
}

async function OwnOrders({
    account,
    question,
    settings,
}: KnownCustomer & { readonly question: OwnOrdersQuestion }) {
    const shown = await readShownOrders(question);

    return isProblem(shown) ? (
        <AccountOutOfReach address={ordersListAddress(question)} />
    ) : (
        <OrderList
            {...shown}
            around={aroundCustomer(settings)}
            showsPoints={account.points !== null}
        />
    );
}

export default async function OrdersPage({ searchParams }: OrdersPageProps) {
    const question = askedOrders(await searchParams);

    return (
        <SignedIn address={ordersListAddress(question)}>
            {(known) => <OwnOrders {...known} question={question} />}
        </SignedIn>
    );
}
