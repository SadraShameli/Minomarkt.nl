import { isProblem } from '@minomarkt/shared/shapes/answers';
import { getTranslations } from 'next-intl/server';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { PageTitle } from '~/components/page/page-title';
import { Panel, PanelTone } from '~/components/page/panels';
import { PartMessages } from '~/components/part-messages';
import {
    ACCOUNT_TEXT,
    AccountFrame,
} from '~/features/account/frame/account-frame';
import { AccountOutOfReach } from '~/features/account/frame/faults';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { SignOutOnPhone } from '~/features/account/frame/sign-out-on-phone';
import type { KnownCustomer } from '~/features/account/frame/signed-in';
import { aroundCustomer } from '~/features/account/orders/order-summary';
import type { OwnLists } from '~/features/account/server/own';
import { cn } from '~/lib/utils';

import { ClaimOrders } from './claim-orders';
import { FirstOrder } from './next-pickup';
import { RecentOrders } from './recent-orders';
import { Tiles } from './tiles';

const GREETING = 'account-greeting';

interface OverviewProps extends KnownCustomer {
    readonly isInsteadOfMissingPage?: boolean;
    readonly lists: OwnLists;
    readonly text?: string;
}

export async function Overview({
    account,
    isInsteadOfMissingPage = false,
    lists,
    settings,
    text,
}: OverviewProps) {
    const [addresses, overview, saved, t] = await Promise.all([
        lists.addresses,
        lists.overview,
        lists.saved,
        getTranslations('account.overview'),
    ]);
    if (isProblem(overview)) {
        return (
            <AccountOutOfReach
                address={accountAddress(AccountSection.Overview)}
            />
        );
    }
    const { customerId, emailConfirmed, points } = account;
    const { lastOrders, ordersToClaim } = overview;
    const around = await aroundCustomer(settings);
    const hasOrders = lastOrders.length > 0;

    return (
        <AccountFrame
            opening={
                <>
                    <PageTitle
                        className="wrap-anywhere outline-none"
                        id={GREETING}
                        tabIndex={-1}
                        title={t('greeting', { name: account.displayName })}
                    />
                    {isInsteadOfMissingPage && (
                        <Enter
                            className={ACCOUNT_TEXT}
                            effect={EntranceEffect.Rise}
                            render={<p />}
                            role="status"
                        >
                            {t('missingPage')}
                        </Enter>
                    )}
                    {text && !isInsteadOfMissingPage && (
                        <Enter
                            className={cn(ACCOUNT_TEXT, 'whitespace-pre-line')}
                            effect={EntranceEffect.Rise}
                            render={<p />}
                        >
                            {text}
                        </Enter>
                    )}
                    <FirstOrder around={around} beat={0} orders={overview} />
                </>
            }
            section={AccountSection.Overview}
            showsPoints={points !== null}
        >
            <Panel tone={PanelTone.Light}>
                <h2 className="sr-only">{t('title')}</h2>
                {(!emailConfirmed || (ordersToClaim ?? 0) > 0) && (
                    <PartMessages parts={['account']}>
                        <ClaimOrders
                            customerId={customerId}
                            focusAfter={GREETING}
                            isConfirmed={emailConfirmed}
                        />
                    </PartMessages>
                )}
                <Tiles
                    addresses={
                        isProblem(addresses) ? null : addresses.addresses.length
                    }
                    points={points}
                    pointsSettings={settings.points}
                    savedDishes={isProblem(saved) ? null : saved.dishIds.length}
                />
                {!hasOrders && <SignOutOnPhone />}
            </Panel>
            {hasOrders && (
                <Panel>
                    <RecentOrders around={around} orders={lastOrders} />
                    <SignOutOnPhone />
                </Panel>
            )}
        </AccountFrame>
    );
}
