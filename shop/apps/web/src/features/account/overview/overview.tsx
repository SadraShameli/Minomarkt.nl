import type { Account } from '@minomarkt/shared/shapes/account';
import { isProblem } from '@minomarkt/shared/shapes/answers';

import { beatsOf, EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { PageTitle } from '~/components/page/page-title';
import { Panel, PanelTone } from '~/components/page/panels';
import { readAddresses, readSavedDishes } from '~/server/shop';

import { ACCOUNT_TEXT, AccountFrame } from '../frame/account-frame';
import { AccountSection } from '../frame/sections';
import { SignOutOnPhone } from '../frame/sign-out';
import type { KnownCustomer } from '../frame/signed-in';
import { aroundCustomer } from '../orders/order-summary';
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
}

function nameOf({ displayName, email, firstName }: Account): string {
    return displayName || firstName || (email.split('@')[0] ?? '');
}

export async function Overview({
    account,
    isInsteadOfMissingPage = false,
    settings,
}: OverviewProps) {
    const [addresses, saved] = await Promise.all([
        readAddresses(),
        readSavedDishes(),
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
                        title={`Hallo, ${nameOf(account)}`}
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
