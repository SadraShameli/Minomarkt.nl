import type {
    OwnOrders,
    OwnOrdersQuestion,
} from '@minomarkt/shared/shapes/account';

import { DrawingName } from '~/components/drawings/names';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { List, ListResults } from '~/components/page/list';
import { ListBar } from '~/components/page/list-bar';
import { ListEmpty } from '~/components/page/list-empty';
import { ListStatus } from '~/components/page/list-status';
import { Pager } from '~/components/page/pager';
import { Panel, PanelTone } from '~/components/page/panels';
import { AccountEmpty } from '~/features/account/frame/account-empty';
import { AccountFrame } from '~/features/account/frame/account-frame';
import { AccountListFault } from '~/features/account/frame/list-fault';
import { AccountSection } from '~/features/account/frame/sections';
import { SignOutOnPhone } from '~/features/account/frame/sign-out';
import { clearLabel, emptyAdvice } from '~/features/account/saved/saved-list';
import type { OrderAround } from '~/features/order';

import { OrderCard } from './order-card';
import {
    kindWord,
    lastOrdersPage,
    orderChoices,
    ordersListAddress,
    OrdersParameter,
} from './order-search';

const EVERYTHING = ordersListAddress({});

interface FoundOrdersProps {
    readonly around: OrderAround;
    readonly own: OwnOrders;
    readonly question: OwnOrdersQuestion;
}

function FoundOrders({ around, own, question }: FoundOrdersProps) {
    const { orders, perKind, total } = own;
    const { kind, page, search } = question;
    const asked = { kind: kindWord(kind), page, word: search };

    return (
        <>
            <Enter effect={EntranceEffect.Rise}>
                <ListBar
                    choices={{
                        items: orderChoices(perKind, question),
                        label: 'Soort',
                        parameter: OrdersParameter.Kind,
                    }}
                    search={{
                        parameter: OrdersParameter.Search,
                        placeholder: 'Zoek op gerecht of nummer',
                        value: search,
                    }}
                    url={EVERYTHING}
                />
            </Enter>
            <Enter effect={EntranceEffect.Rise}>
                <ListStatus
                    clearLabel={clearLabel(asked)}
                    count={
                        total === 1 ? '1 bestelling' : `${total} bestellingen`
                    }
                    isClearShown={kind !== null || search !== ''}
                    url={EVERYTHING}
                />
            </Enter>
            <ListResults>
                {orders.length > 0 ? (
                    <ul className="grid gap-space-11-12">
                        {orders.map((order) => (
                            <OrderCard
                                around={around}
                                key={order.number}
                                order={order}
                            />
                        ))}
                    </ul>
                ) : (
                    <ListEmpty
                        clearLabel={clearLabel(asked)}
                        heading={<h2 />}
                        text={emptyAdvice(asked)}
                        title="Geen bestellingen gevonden"
                        url={EVERYTHING}
                    />
                )}
                <Pager
                    addresses={Array.from(
                        { length: lastOrdersPage(total) },
                        (_, place) =>
                            ordersListAddress({
                                kind,
                                page: place + 1,
                                search,
                            }),
                    )}
                    current={page}
                    label="Paginering van bestellingen"
                />
            </ListResults>
        </>
    );
}

interface OrderListProps extends Omit<FoundOrdersProps, 'own'> {
    readonly own: OwnOrders | null;
    readonly showsPoints: boolean;
}

export function OrderList({
    around,
    own,
    question,
    showsPoints,
}: OrderListProps) {
    const hasNone =
        own?.total === 0 && question.kind === null && question.search === '';

    return (
        <AccountFrame section={AccountSection.Orders} showsPoints={showsPoints}>
            <Panel tone={PanelTone.Light}>
                {hasNone ? (
                    <AccountEmpty
                        drawing={DrawingName.AccountBurger}
                        title="Nog geen bestellingen"
                    />
                ) : (
                    <List hasFailed={own === null}>
                        {own === null ? (
                            <AccountListFault
                                address={ordersListAddress(question)}
                            />
                        ) : (
                            <FoundOrders
                                around={around}
                                own={own}
                                question={question}
                            />
                        )}
                    </List>
                )}
                <SignOutOnPhone />
            </Panel>
        </AccountFrame>
    );
}
