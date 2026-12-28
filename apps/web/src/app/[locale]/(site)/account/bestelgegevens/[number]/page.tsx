import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';

import { AccountOutOfReach } from '~/features/account/frame/faults';
import { orderAddress } from '~/features/account/frame/sections';
import {
    type KnownCustomer,
    SignedIn,
} from '~/features/account/frame/signed-in';
import { OrderNotFound, OrderPage } from '~/features/account/orders/order-page';
import { whenSignedIn } from '~/features/account/server/own';
import { readShownOrder } from '~/features/order/read-order';
import { HandOver } from '~/lib/query/hand-over';
import { queryKeys } from '~/lib/query/query-keys';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('account.frame');
    return { title: t('titles.order') };
}

const NOT_YOURS: ReadonlySet<ProblemCode> = new Set([
    ProblemCode.NotAllowed,
    ProblemCode.NotFound,
]);

async function OwnOrder({
    account: { customerId, points },
    number,
    reading,
}: KnownCustomer & {
    readonly number: string;
    readonly reading: ReturnType<typeof readShownOrder>;
}) {
    const answer = await reading;
    const showsPoints = points !== null;
    if (isProblem(answer)) {
        return NOT_YOURS.has(answer.code) ? (
            <OrderNotFound showsPoints={showsPoints} />
        ) : (
            <AccountOutOfReach address={orderAddress(number)} />
        );
    }

    return (
        <HandOver
            answers={[
                {
                    answer,
                    queryKey: queryKeys.order(
                        customerId,
                        number,
                        await getLocale(),
                    ),
                },
            ]}
        >
            <OrderPage
                number={number}
                owner={customerId}
                showsPoints={showsPoints}
            />
        </HandOver>
    );
}

export default async function OwnOrderPage({
    params,
}: PageProps<'/[locale]/account/bestelgegevens/[number]'>) {
    const { number } = await params;
    const reading = whenSignedIn(() =>
        readShownOrder({ key: null, number }, { isReturning: false }),
    );

    return (
        <SignedIn address={orderAddress(number)}>
            {(known) => (
                <OwnOrder {...known} number={number} reading={reading} />
            )}
        </SignedIn>
    );
}
