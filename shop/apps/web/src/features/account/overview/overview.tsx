import { isProblem } from '@minomarkt/shared/shapes/answers';

import { beatsOf, EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { PageTitle } from '~/components/page/page-title';
import { Panel, PanelTone } from '~/components/page/panels';
import {
    ACCOUNT_TEXT,
    AccountFrame,
} from '~/features/account/frame/account-frame';
import { AccountSection } from '~/features/account/frame/sections';
import { SignOutOnPhone } from '~/features/account/frame/sign-out';
import type { KnownCustomer } from '~/features/account/frame/signed-in';
import { aroundCustomer } from '~/features/account/orders/order-summary';
import type { OwnLists } from '~/features/account/server/own-lists';
import { cn } from '~/lib/utils';

import { ClaimOrders } from './claim-orders';
import { FirstOrder } from './next-pickup';
import { RecentOrders } from './recent-orders';
import { Tiles } from './tiles';

const GREETING = 'account-greeting';
const MISSING_PAGE = 'Deze pagina bestaat niet. Hier is je overzicht.';

const [TITLE_BEAT, TEXT_BEAT, CARD_BEAT] = beatsOf([
    EntranceEffect.Title,
    EntranceEffect.Rise,
    EntranceEffect.Card,
]);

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
    const [addresses, saved] = await Promise.all([
        lists.addresses,
        lists.saved,
    ]);
    const { emailConfirmed, lastOrders, ordersToClaim, points } = account;
    const around = aroundCustomer(settings);
    const hasOrders = lastOrders.length > 0;

    return (
        <AccountFrame
            opening={
                <>
                    <PageTitle
                        beat={TITLE_BEAT}
                        className="wrap-anywhere outline-none"
                        id={GREETING}
                        tabIndex={-1}
                        title={`Hallo, ${account.displayName}`}
                    />
                    {isInsteadOfMissingPage && (
                        <Enter
                            beat={TEXT_BEAT}
                            className={ACCOUNT_TEXT}
                            effect={EntranceEffect.Rise}
                            render={<p />}
                            role="status"
                        >
                            {MISSING_PAGE}
                        </Enter>
                    )}
                    {text && !isInsteadOfMissingPage && (
                        <Enter
                            beat={TEXT_BEAT}
                            className={cn(ACCOUNT_TEXT, 'whitespace-pre-line')}
                            effect={EntranceEffect.Rise}
                            render={<p />}
                        >
                            {text}
                        </Enter>
                    )}
                    <FirstOrder
                        account={account}
                        around={around}
                        beat={CARD_BEAT}
                    />
                </>
            }
            section={AccountSection.Overview}
            showsPoints={points !== null}
        >
            <Panel tone={PanelTone.Light}>
                <h2 className="sr-only">Account</h2>
                {(!emailConfirmed || (ordersToClaim ?? 0) > 0) && (
                    <ClaimOrders
                        focusAfter={GREETING}
                        isConfirmed={emailConfirmed}
                    />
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
