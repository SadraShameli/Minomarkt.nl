import { isProblem } from '@minomarkt/shared/shapes/answers';
import { getLocale } from 'next-intl/server';

import { PartMessages } from '~/components/part-messages';
import { PageOf } from '~/features/account/frame/page-owner';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { readOwnCustomer } from '~/features/account/server/own';
import { SessionPlace } from '~/features/account/server/session-place';
import { HandOver } from '~/lib/query/hand-over';
import { readSession } from '~/server/session';
import { readSettings } from '~/server/shop';

import { FollowOrder } from './follow-order';
import { type AskedOrder, privateAddress } from './order-address';
import { OrderHidden, Unseen, unseenAfter } from './order-hidden';
import { orderKey } from './order-query';
import { readShownOrder } from './read-order';
import { PicturesOfPage } from './server-pictures';
import { readShopPages } from './shop-pages';

async function SeenOrder({ order }: { readonly order: AskedOrder }) {
    const [answer, own, locale, pages, session, settings] = await Promise.all([
        readShownOrder(order, { isReturning: true }),
        readOwnCustomer(),
        getLocale(),
        readShopPages(),
        readSession(),
        readSettings(),
    ]);
    const owner = isProblem(own) ? null : own.customer.id;
    const isSeen = !isProblem(answer) && !isProblem(settings);

    return (
        <>
            <PageOf customerId={owner}>
                <HandOver
                    answers={
                        isSeen
                            ? [
                                  {
                                      answer,
                                      queryKey: orderKey(order, owner, locale),
                                  },
                              ]
                            : []
                    }
                >
                    <PicturesOfPage
                        address={
                            isProblem(settings)
                                ? null
                                : settings.company.address
                        }
                    >
                        <FollowOrder
                            seen={
                                isSeen
                                    ? {
                                          isSignedIn: session !== null,
                                          order,
                                          owner,
                                          pages,
                                      }
                                    : null
                            }
                        >
                            {!isSeen && (
                                <OrderHidden
                                    address={privateAddress(order)}
                                    pages={pages}
                                    reason={
                                        isProblem(answer)
                                            ? unseenAfter(answer)
                                            : Unseen.OutOfReach
                                    }
                                />
                            )}
                        </FollowOrder>
                    </PicturesOfPage>
                </HandOver>
            </PageOf>
            {isSeen && order.key === null && (
                <SessionPlace
                    signInAddress={accountAddress(AccountSection.Orders)}
                />
            )}
        </>
    );
}

export async function OrderPage({
    order,
}: {
    readonly order: AskedOrder | null;
}) {
    return (
        <main>
            <PartMessages parts={['order']}>
                {order === null ? (
                    <FollowOrder seen={null}>
                        <OrderHidden
                            address=""
                            pages={await readShopPages()}
                            reason={Unseen.Hidden}
                        />
                    </FollowOrder>
                ) : (
                    <SeenOrder key={order.number} order={order} />
                )}
            </PartMessages>
        </main>
    );
}
