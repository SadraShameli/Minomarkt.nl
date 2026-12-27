import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Metadata } from 'next';

import { AccountOutOfReach } from '~/features/account/frame/out-of-reach';
import { orderAddress } from '~/features/account/frame/sections';
import {
    type KnownCustomer,
    SignedIn,
} from '~/features/account/frame/signed-in';
import {
    OrderNotFound,
    OrderPage,
} from '~/features/account/orders/order-page';
import { aroundCustomer } from '~/features/account/orders/order-summary';
import { whenSignedIn } from '~/features/account/server/when-signed-in';
import { readOrder } from '~/server/shop';

export const metadata: Metadata = { title: 'Bestelgegevens' };

const NOT_YOURS: readonly ProblemCode[] = [
    ProblemCode.NotAllowed,
    ProblemCode.NotFound,
];

interface OwnOrderPageProps {
    readonly params: Promise<{ readonly number: string }>;
}

async function OwnOrder({
    account,
    number,
    reading,
    settings,
}: KnownCustomer & {
    readonly number: string;
    readonly reading: ReturnType<typeof readOrder>;
}) {
    const order = await reading;
    const showsPoints = account.points !== null;

    if (!isProblem(order)) {
        return (
            <OrderPage
                around={aroundCustomer(settings)}
                order={order}
                showsPoints={showsPoints}
            />
        );
    }
    return NOT_YOURS.includes(order.code) ? (
        <OrderNotFound showsPoints={showsPoints} />
    ) : (
        <AccountOutOfReach address={orderAddress(number)} />
    );
}

export default async function OwnOrderPage({ params }: OwnOrderPageProps) {
    const { number } = await params;
    const reading = whenSignedIn(() => readOrder({ key: null, number }));

    return (
        <SignedIn address={orderAddress(number)}>
            {(known) => (
                <OwnOrder {...known} number={number} reading={reading} />
            )}
        </SignedIn>
    );
}
