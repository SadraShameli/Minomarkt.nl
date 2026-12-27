import type { OwnOrdersQuestion } from '@minomarkt/shared/shapes/account';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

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
import { readShownOrders, whenSignedIn } from '~/features/account/server/own';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('account.frame');
    return { title: t('titles.orders') };
}

async function OwnOrders({
    account,
    question,
    reading,
    settings,
}: KnownCustomer & {
    readonly question: OwnOrdersQuestion;
    readonly reading: ReturnType<typeof readShownOrders>;
}) {
    const shown = await reading;

    return (
        <OrderList
            {...(isProblem(shown) ? { own: null, question } : shown)}
            around={await aroundCustomer(settings)}
            showsPoints={account.points !== null}
        />
    );
}

export default async function OrdersPage({
    searchParams,
}: PageProps<'/[locale]/account/bestellingen'>) {
    const question = askedOrders(await searchParams);
    const reading = whenSignedIn(() => readShownOrders(question));

    return (
        <SignedIn address={ordersListAddress(question)}>
            {(known) => (
                <OwnOrders {...known} question={question} reading={reading} />
            )}
        </SignedIn>
    );
}
