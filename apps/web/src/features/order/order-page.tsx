import { createHash } from 'node:crypto';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import { getLocale } from 'next-intl/server';

import { ChosenWords } from '~/components/chosen-words';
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

import { ORDER_WORDS } from './browser-words';
import { FollowOrder } from './follow-order';
import { type AskedOrder, privateAddress } from './order-address';
import { OrderHidden, Unseen, unseenAfter } from './order-hidden';
import { orderKey } from './order-query';
import { PlaceCard } from './place-card';
import { readShownOrder } from './read-order';
import { readShopPages } from './shop-pages';
import { WholeOrder } from './whole-order';

async function SeenOrder({ order: given }: { readonly order: AskedOrder }) {
    const [answer, own, locale, pages, session, settings] = await Promise.all([
        readShownOrder(given, { isReturning: true }),
        readOwnCustomer(),
        getLocale(),
        readShopPages(),
        readSession(),
        readSettings(),
    ]);
    const order =
        given.key === null
            ? given
            : {
                  ...given,
                  accessId: createHash('sha256')
                      .update(given.key)
                      .digest('hex'),
              };
    const owner = isProblem(own) ? null : own.customer.id;
    const around = isProblem(settings)
        ? null
        : {
              isSignedIn: session !== null,
              order,
              pages,
              place: <PlaceCard address={settings.company.address} />,
          };
    const isSeen = !isProblem(answer) && around !== null;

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
                    <FollowOrder
                        key={order.accessId ?? owner}
                        seen={
                            around && !isProblem(answer)
                                ? {
                                      around,
                                      first: (
                                          <WholeOrder
                                              around={around}
                                              shown={answer}
                                          />
                                      ),
                                      owner,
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
            <ChosenWords order={ORDER_WORDS}>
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
            </ChosenWords>
        </main>
    );
}
