import { isProblem } from '@minomarkt/shared/shapes/answers';

import { PartMessages } from '~/components/part-messages';
import { PageOf } from '~/features/account/frame/page-owner';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { readOwnCustomer } from '~/features/account/server/own';
import { SessionPlace } from '~/features/account/server/session-place';

import { FollowOrder } from './follow-order';
import { type AskedOrder, privateAddress } from './order-address';
import { OrderHidden, Unseen } from './order-hidden';
import { isShown, readShownOrder } from './order-shown';
import { readShopPages } from './shop-pages';

export async function OrderPage({
    order,
}: {
    readonly order: AskedOrder | null;
}) {
    const [answer, own] = await Promise.all([
        order === null
            ? Unseen.Hidden
            : readShownOrder(order, { isReturning: true }),
        readOwnCustomer(),
    ]);
    return (
        <main>
            <PageOf customerId={isProblem(own) ? null : own.customer.id}>
                <PartMessages parts={['order']}>
                    {isShown(answer) ? (
                        <FollowOrder
                            first={answer}
                            key={order?.number}
                            order={order}
                        />
                    ) : (
                        <FollowOrder
                            first={null}
                            key={order?.number}
                            order={order}
                        >
                            <OrderHidden
                                address={
                                    order === null ? '' : privateAddress(order)
                                }
                                pages={await readShopPages()}
                                reason={answer}
                            />
                        </FollowOrder>
                    )}
                </PartMessages>
            </PageOf>
            {isShown(answer) && order?.key === null && (
                <SessionPlace
                    signInAddress={accountAddress(AccountSection.Orders)}
                />
            )}
        </main>
    );
}
