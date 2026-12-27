import 'server-only';

import type { OrderView } from '@minomarkt/shared/shapes/order';
import type {
    OrderingForSite,
    SiteSettings,
} from '@minomarkt/shared/shapes/site-settings';
import { WayToPay } from '@minomarkt/shared/values/order';
import type { ReactNode } from 'react';

import { Icon, IconName } from '~/components/icons';
import { phoneInGroups } from '~/components/page/contact-details';
import { PageTitle } from '~/components/page/page-title';
import { Panel, Panels, PanelTone } from '~/components/page/panels';
import { Alert, AlertContent } from '~/components/ui/alert';
import { Card } from '~/components/ui/card';
import { CheckoutSection } from '~/features/checkout/checkout-parts';
import { CheckoutPart } from '~/features/checkout/steps-done';
import { pickupClockText, pickupDateText } from '~/lib/dutch';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

import type { AskedOrder } from './order-address';
import {
    OrderButtonItems,
    type UsableButton,
    usableButtons,
} from './order-buttons';
import { OrderRow, orderState } from './order-state';
import { OrderSummary } from './order-summary';
import { PayForm } from './pay-form';
import { cardSettingsOf } from './pay/card-settings';
import { sellerOf } from './pay/seller-details';
import {
    type ChosenWay,
    payOptions,
    wayOf,
    type WaysThatAreOn,
} from './pay/ways-to-pay';
import type { ShopPages } from './shop-pages';

const CLOSED_ROWS: ReadonlySet<OrderRow> = new Set([
    OrderRow.ExpiredTimeOver,
    OrderRow.ExpiredTimeGone,
    OrderRow.ExpiredPartsGone,
    OrderRow.ExpiredBankChecks,
]);

interface PayScreenProps {
    readonly order: AskedOrder;
    readonly pages: ShopPages;
    readonly settings: SiteSettings;
    readonly view: OrderView;
}

function waysFor(
    { possible }: Pick<OrderView, 'possible'>,
    { payMethods, waysToPay }: OrderingForSite,
): WaysThatAreOn {
    const isPossible: Readonly<Record<WayToPay, boolean>> = {
        [WayToPay.Cash]: possible.otherWay.possible,
        [WayToPay.Online]: possible.pay.possible,
    };
    return {
        payMethods,
        waysToPay: waysToPay.filter((way) => isPossible[way]),
    };
}

function startOf(
    { lastAttempt, method }: OrderView,
    ways: WaysThatAreOn,
): ChosenWay | null {
    const options = payOptions(ways);
    const earlier = lastAttempt?.method ?? method;
    const option = options.find((one) => one === earlier) ?? options[0];
    return option === undefined ? null : wayOf(option);
}

function Closed({
    buttons,
    order,
    text,
}: {
    readonly buttons: readonly UsableButton[];
    readonly order: AskedOrder;
    readonly text: string;
}) {
    return (
        <Card className="justify-center">
            <Alert>
                <Icon name={IconName.Clock} />
                <AlertContent>
                    <p>{unbroken(text)}</p>
                </AlertContent>
            </Alert>
            <div className="flex flex-wrap items-center gap-x-space-23-28 gap-y-space-11-12">
                <OrderButtonItems buttons={buttons} order={order} />
            </div>
        </Card>
    );
}

function Moment({
    pickup,
}: {
    readonly pickup: NonNullable<OrderView['pickup']>;
}) {
    return (
        <Card className="gap-1">
            <h2 className="text-16-17">Afhaalmoment</h2>
            <p className="text-[clamp(26px,3vw,34px)] leading-[1.1] font-extrabold tracking-[-0.02em]">
                <span className="inline-block first-letter:uppercase">
                    {unbroken(pickupDateText(pickup))}
                </span>{' '}
                <span className="inline-block whitespace-nowrap tabular-nums">
                    {pickupClockText(pickup)}
                </span>
            </p>
        </Card>
    );
}

function Layout({
    children,
    isClosed = false,
    view,
}: {
    readonly children: ReactNode;
    readonly isClosed?: boolean;
    readonly view: OrderView;
}) {
    return (
        <Panels>
            <Panel className="min-h-svh" tone={PanelTone.Light}>
                <PageTitle
                    className="mb-5 desktop:mb-9"
                    title="Betaling afronden"
                />
                <div className="grid grid-cols-[minmax(0,1fr)] gap-3.5 desktop:gap-6 min-[1001px]:grid-cols-[minmax(0,1fr)_clamp(380px,31vw,440px)] min-[1001px]:items-start">
                    <div
                        className={cn(
                            'grid min-w-0 gap-3.5 desktop:gap-6',
                            isClosed && 'min-[1001px]:self-stretch',
                        )}
                    >
                        {children}
                    </div>
                    <OrderSummary view={view} />
                </div>
            </Panel>
        </Panels>
    );
}

export function payScreen({
    order,
    pages,
    settings: { company, keys, messages, ordering, points, reviews },
    view,
}: PayScreenProps): ReactNode {
    const { coolingOff, openCents, pickup, possible } = view;
    const { buttons, row, text } = orderState(view, {
        isSignedIn: false,
        phone: phoneInGroups(company.phone),
        pointsAreOn: points.enabled,
        ways: messages,
    });
    if (possible.pay.possible || possible.otherWay.possible) {
        const ways = waysFor(view, ordering);
        return (
            <Layout view={view}>
                {pickup !== null && <Moment pickup={pickup} />}
                <CheckoutSection
                    part={CheckoutPart.Payment}
                    title="Betaalmethode"
                >
                    <p className="mb-space-16-20 not-noscript:hidden">
                        Voor betalen heeft deze pagina JavaScript nodig. Zet het
                        aan, of bel ons op {phoneInGroups(company.phone)}.
                    </p>
                    <PayForm
                        card={cardSettingsOf(keys)}
                        coolingOff={coolingOff}
                        order={order}
                        pickup={pickup}
                        privacyUrl={pages.privacyUrl}
                        seller={sellerOf(company)}
                        start={startOf(view, ways)}
                        totalCents={Math.max(0, openCents)}
                        ways={ways}
                    />
                </CheckoutSection>
            </Layout>
        );
    }
    return CLOSED_ROWS.has(row) ? (
        <Layout isClosed view={view}>
            <Closed
                buttons={usableButtons(buttons, {
                    googleUrl: reviews.googleUrl,
                    order,
                    pages,
                })}
                order={order}
                text={text}
            />
        </Layout>
    ) : null;
}
