import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import type { SearchParams } from 'nuqs/server';

import {
    type KnownCustomer,
    SignedIn,
} from '~/features/account/frame/signed-in';
import { askedQuestion } from '~/features/account/list/asked-question';
import { HandOverList } from '~/features/account/list/hand-over-list';
import { OrderList } from '~/features/account/orders/order-list';
import {
    askedOrders,
    ordersListAddress,
} from '~/features/account/orders/order-search';
import { readShownOrders } from '~/features/account/orders/read-orders';
import { whenSignedIn } from '~/features/account/server/own';
import { queryKeys } from '~/lib/query/query-keys';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('account.frame');
    return { title: t('titles.orders') };
}

async function OwnOrders({
    account: { customerId, points },
    asked,
    reading,
}: KnownCustomer & {
    readonly asked: SearchParams;
    readonly reading: ReturnType<typeof readShownOrders>;
}) {
    const answer = await reading;

    return (
        <HandOverList
            answer={answer}
            queryKey={queryKeys.orderList(
                customerId,
                await getLocale(),
                askedQuestion(asked),
            )}
        >
            <OrderList
                orders={isProblem(answer) ? [] : answer.orders}
                owner={customerId}
                showsPoints={points !== null}
            />
        </HandOverList>
    );
}

export default async function OrdersPage({
    searchParams,
}: PageProps<'/[locale]/account/bestellingen'>) {
    const asked = await searchParams;
    const question = askedOrders(asked);
    const reading = whenSignedIn(() => readShownOrders(question));

    return (
        <SignedIn address={ordersListAddress(question)}>
            {(known) => (
                <OwnOrders {...known} asked={asked} reading={reading} />
            )}
        </SignedIn>
    );
}
