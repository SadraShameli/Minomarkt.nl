import 'server-only';

import { dayWithoutYearText } from '@minomarkt/shared/format';
import { isolated } from '@minomarkt/shared/isolated';
import type { OrderView } from '@minomarkt/shared/shapes/order';
import type {
    OrderingForSite,
    SiteSettings,
} from '@minomarkt/shared/shapes/site-settings';
import { WayToPay } from '@minomarkt/shared/values/order';
import { Clock } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { phoneInGroups } from '~/components/page/contact-details';
import { PageTitle } from '~/components/page/page-title';
import { Panel, Panels, PanelTone } from '~/components/page/panels';
import { Alert, AlertContent } from '~/components/ui/alert';
import { Card } from '~/components/ui/card';
import { CheckoutSection } from '~/features/checkout/checkout-parts';
import { CheckoutPart } from '~/features/checkout/steps-done';
import { pickupClockText } from '~/lib/dutch';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

import type { AskedOrder } from './order-address';
import { OrderButtonItems } from './order-buttons';
import { OrderRow } from './order-kinds';
import { orderState, type OrderWords } from './order-state';
import { OrderSummary } from './order-summary';
import { OrderTiles } from './order-tile';
import { PayForm } from './pay-form';
import { cardSettingsOf } from './pay/card-settings';
import { startWay, type WaysThatAreOn } from './pay/ways-to-pay';
import type { ShopPages } from './shop-pages';
import type { UsableButton } from './shown-order';
import { usableButtons } from './usable-buttons';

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
    readonly words: OrderWords;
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
                <Clock />
                <AlertContent>
                    <p>{unbroken(text)}</p>
                </AlertContent>
            </Alert>
            <OrderTiles>
                <OrderButtonItems buttons={buttons} order={order} />
            </OrderTiles>
        </Card>
    );
}

function Moment({
    pickup,
}: {
    readonly pickup: NonNullable<OrderView['pickup']>;
}) {
    const locale = useLocale();
    const t = useTranslations('order.facts');

    return (
        <Card className="gap-1">
            <h2 className="text-16-17">{t('moment')}</h2>
            <p className="text-[clamp(26px,3vw,34px)] leading-[1.1] font-extrabold tracking-[-0.02em] max-[349px]:text-[21px] large-text:text-[18px]">
                <span className="inline-block first-letter:uppercase">
                    {unbroken(dayWithoutYearText(pickup.day, locale))}
                </span>{' '}
                <span className="inline-block whitespace-nowrap tabular-nums">
                    {pickupClockText(pickup, locale)}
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
    const t = useTranslations('order.pay');

    return (
        <Panels>
            <Panel isTall tone={PanelTone.Light}>
                <PageTitle className="mb-5 desktop:mb-9" title={t('title')} />
                <div className="grid grid-cols-[minmax(0,1fr)] gap-3.5 desktop:gap-6 min-[1001px]:grid-cols-[minmax(0,1fr)_clamp(380px,31vw,440px)] min-[1001px]:items-start">
                    <div
                        className={cn(
                            'grid min-w-0 gap-3.5 desktop:gap-6 min-[1001px]:col-start-1 min-[1001px]:row-start-1',
                            isClosed && 'min-[1001px]:self-stretch',
                        )}
                    >
                        {children}
                    </div>
                    <OrderSummary
                        className="min-[1001px]:col-start-2 min-[1001px]:row-start-1"
                        view={view}
                    />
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
    words,
}: PayScreenProps): ReactNode {
    const { openCents, pickup, possible } = view;
    const phone = phoneInGroups(company.phone);
    const { buttons, row, text } = orderState(view, {
        isSignedIn: false,
        ...words,
        phone,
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
                    title={words.t('pay.choice')}
                >
                    <p className="mb-space-16-20 not-noscript:hidden">
                        {words.t('pay.needsScripts', {
                            phone: isolated(phone, words.locale),
                        })}
                    </p>
                    <PayForm
                        card={cardSettingsOf(keys)}
                        order={order}
                        privacyUrl={pages.privacyUrl}
                        start={startWay(
                            ways,
                            view.lastAttempt?.method ?? view.method,
                        )}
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
