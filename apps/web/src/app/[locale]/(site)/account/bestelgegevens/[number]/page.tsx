import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { AccountOutOfReach } from '~/features/account/frame/faults';
import { orderAddress } from '~/features/account/frame/sections';
import {
    type KnownCustomer,
    SignedIn,
} from '~/features/account/frame/signed-in';
import { OrderNotFound, OrderPage } from '~/features/account/orders/order-page';
import { aroundCustomer } from '~/features/account/orders/order-summary';
import { whenSignedIn } from '~/features/account/server/own';
import { readOrder } from '~/server/shop';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('account.frame');
    return { title: t('titles.order') };
}

const NOT_YOURS: ReadonlySet<ProblemCode> = new Set([
    ProblemCode.NotAllowed,
    ProblemCode.NotFound,
]);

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
                around={await aroundCustomer(settings)}
                order={order}
                showsPoints={showsPoints}
            />
        );
    }
    return NOT_YOURS.has(order.code) ? (
        <OrderNotFound showsPoints={showsPoints} />
    ) : (
        <AccountOutOfReach address={orderAddress(number)} />
    );
}

export default async function OwnOrderPage({
    params,
}: PageProps<'/[locale]/account/bestelgegevens/[number]'>) {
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
