import { PartMessages } from '~/components/part-messages';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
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
    const answer =
        order === null
            ? Unseen.Hidden
            : await readShownOrder(order, { isReturning: true });
    return (
        <main>
            <PartMessages parts={['order']}>
                {isShown(answer) ? (
                    <FollowOrder
                        first={answer}
                        key={order?.number}
                        order={order}
                    />
                ) : (
                    <FollowOrder first={null} key={order?.number} order={order}>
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
            {isShown(answer) && order?.key === null && (
                <SessionPlace
                    signInAddress={accountAddress(AccountSection.Orders)}
                />
            )}
        </main>
    );
}
