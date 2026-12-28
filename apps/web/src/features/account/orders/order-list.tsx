import type { Id } from '@minomarkt/shared/shapes/basics';
import { useTranslations } from 'next-intl';

import { Panel, PanelTone } from '~/components/page/panels';
import { AccountEmpty } from '~/features/account/frame/account-empty';
import { AccountFrame } from '~/features/account/frame/account-frame';
import { AccountListFault } from '~/features/account/frame/faults';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { SignOutOnPhone } from '~/features/account/frame/sign-out-on-phone';

import { OrderRows } from './order-rows';
import { OwnOrders } from './own-orders';
import type { ShownOrder } from './shown-orders';

export function OrderList({
    orders,
    owner,
    showsPoints,
}: {
    readonly orders: readonly ShownOrder[];
    readonly owner: Id;
    readonly showsPoints: boolean;
}) {
    const t = useTranslations('account');

    return (
        <AccountFrame section={AccountSection.Orders} showsPoints={showsPoints}>
            <Panel tone={PanelTone.Light}>
                <OwnOrders
                    empty={<AccountEmpty title={t('orders.empty')} />}
                    fault={
                        <AccountListFault
                            address={accountAddress(AccountSection.Orders)}
                        />
                    }
                    owner={owner}
                    texts={{
                        kind: t('frame.kind'),
                        noneFound: t('orders.noneFound'),
                        pages: t('orders.pages'),
                        pickup: t('orders.pickupMoment'),
                        search: t('orders.search'),
                    }}
                >
                    <OrderRows
                        orders={orders}
                        pickupLabel={t('orders.pickupMoment')}
                    />
                </OwnOrders>
                <SignOutOnPhone />
            </Panel>
        </AccountFrame>
    );
}
