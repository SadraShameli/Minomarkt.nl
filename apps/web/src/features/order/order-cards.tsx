import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { Panel, PanelTone } from '~/components/page/panels';
import { Card, CardContent, CardTitle } from '~/components/ui/card';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

import { CORNERS } from './card-corners';
import { KeepLink } from './keep-link';
import type { AskedOrder } from './order-address';
import { OrderAmounts } from './order-amounts';
import { OrderButtonItems } from './order-buttons';
import { CoinDrawing } from './order-drawings';
import { OrderExtra } from './order-kinds';
import { OrderLines } from './order-lines';
import { shoppingLink } from './order-links';
import { OrderSteps } from './order-steps';
import { OrderOnward, OrderTile, OrderTiles } from './order-tile';
import type { ShopPages } from './shop-pages';
import type { ShownOrder } from './shown-order';

const GAP = 'grid grid-cols-[minmax(0,1fr)] gap-3.5 desktop:gap-6';

const POINTS: ReadonlySet<OrderExtra> = new Set([
    OrderExtra.PointsEarned,
    OrderExtra.PointsExpected,
    OrderExtra.PointsGivenBack,
    OrderExtra.PointsInvitation,
    OrderExtra.PointsTakenOff,
]);

interface OrderCardsProps {
    readonly isSignedIn: boolean;
    readonly order: AskedOrder;
    readonly pages: Pick<ShopPages, 'orderUrl'>;
    readonly place: ReactNode;
    readonly shown: ShownOrder;
}

type ShownExtra = ShownOrder['extras'][number];

function PageCard({
    children,
    isLarge = false,
    title,
}: {
    readonly children: ReactNode;
    readonly isLarge?: boolean;
    readonly title?: string;
}) {
    return (
        <Enter
            data-drawing-area=""
            effect={EntranceEffect.Card}
            render={
                <Card
                    className={cn(
                        CORNERS,
                        'gap-space-9-10 desktop:data-[size=default]:py-8',
                    )}
                />
            }
        >
            {title !== undefined && (
                <CardTitle
                    className={cn(
                        'leading-[1.05]',
                        isLarge
                            ? 'text-[24px] desktop:text-[34px]'
                            : 'text-[22px] desktop:text-[26px]',
                    )}
                >
                    <h2>{title}</h2>
                </CardTitle>
            )}
            <CardContent>{children}</CardContent>
        </Enter>
    );
}

function ExtraCard({
    extra: { buttons, text },
    order,
}: {
    readonly extra: ShownExtra;
    readonly order: AskedOrder;
}) {
    return (
        <PageCard>
            <p className="max-w-[40em] text-pretty">{unbroken(text)}</p>
            {buttons.length > 0 && (
                <div className="mt-space-12-14">
                    <OrderTiles>
                        <OrderButtonItems
                            buttons={buttons}
                            order={order}
                        />
                    </OrderTiles>
                </div>
            )}
        </PageCard>
    );
}

function PointsCard({
    extras,
    order,
}: {
    readonly extras: readonly ShownExtra[];
    readonly order: AskedOrder;
}) {
    const t = useTranslations('common.amounts');
    const buttons = extras.flatMap((extra) => extra.buttons);

    return (
        extras.length > 0 && (
            <PageCard title={t('points')}>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-space-14-16">
                    <div className="grid gap-1.5">
                        {extras.map(({ kind, text }) => (
                            <p key={kind}>{unbroken(text)}</p>
                        ))}
                    </div>
                    <CoinDrawing className="[&>svg]:size-size-44-52" />
                </div>
                {buttons.length > 0 && (
                    <div className="mt-space-12-14">
                        <OrderTiles>
                            <OrderButtonItems
                                buttons={buttons}
                                isAllTiles
                                order={order}
                            />
                        </OrderTiles>
                    </div>
                )}
            </PageCard>
        )
    );
}

function CollectorCard({
    collector: { name, phone },
}: {
    readonly collector: NonNullable<ShownOrder['collector']>;
}) {
    const t = useTranslations('order.cards');

    return (
        <PageCard title={t('collector')}>
            <p className="wrap-anywhere">
                <bdi>{name}</bdi>
            </p>
            {phone !== '' && (
                <p>
                    <span dir="ltr">{phone}</span>
                </p>
            )}
        </PageCard>
    );
}

export function OrderCards({
    isSignedIn,
    order,
    pages,
    place,
    shown,
}: OrderCardsProps) {
    const t = useTranslations('order');
    const { collector, entries, extras, linkToKeep, note, steps, sums } = shown;
    const buttons = shown.buttons.filter(({ isBelow }) => isBelow);
    const points = extras.filter(({ kind }) => POINTS.has(kind));
    const others = extras.filter(
        ({ kind }) => kind !== OrderExtra.TimeChanged && !POINTS.has(kind),
    );
    return (
        <Panel className={cn(GAP, 'content-start')} tone={PanelTone.Light}>
            {steps.length > 0 && (
                <PageCard>
                    <OrderSteps steps={steps} />
                </PageCard>
            )}
            <div
                className={cn(
                    GAP,
                    'min-[1001px]:grid-cols-[minmax(0,1fr)_clamp(380px,31vw,440px)] min-[1001px]:items-start',
                )}
            >
                <div className={GAP}>
                    {linkToKeep !== null && (
                        <PageCard title={t('cards.keepLink')}>
                            <KeepLink address={linkToKeep} />
                        </PageCard>
                    )}
                    {others.map((extra) => (
                        <ExtraCard
                            extra={extra}
                            key={extra.kind}
                            order={order}
                        />
                    ))}
                    <PageCard isLarge title={t('cards.order')}>
                        <OrderLines entries={entries} />
                        <div className="mt-space-16-18 border-t-2 border-primary-200 pt-space-16-18">
                            <OrderAmounts sums={sums} />
                        </div>
                    </PageCard>
                </div>
                <div className={GAP}>
                    {place}
                    {note !== '' && (
                        <PageCard title={t('cards.note')}>
                            <p
                                className="wrap-anywhere whitespace-pre-line"
                                dir="auto"
                            >
                                {note}
                            </p>
                        </PageCard>
                    )}
                    {collector !== null && (
                        <CollectorCard collector={collector} />
                    )}
                    <PointsCard extras={points} order={order} />
                    <PageCard title={t('cards.onward')}>
                        <p className="mb-space-14-16">
                            {t(
                                isSignedIn
                                    ? 'cards.onwardText'
                                    : 'cards.onwardTextGuest',
                            )}
                        </p>
                        <nav aria-label={t('cards.onward')}>
                            <OrderTiles>
                                {isSignedIn && (
                                    <OrderTile
                                        link={{
                                            title: t('actions.myOrders'),
                                            url: accountAddress(
                                                AccountSection.Orders,
                                            ),
                                        }}
                                        sign={OrderOnward.MyOrders}
                                    />
                                )}
                                <OrderButtonItems
                                    buttons={buttons}
                                    isAllTiles
                                    order={order}
                                />
                                <OrderTile
                                    link={shoppingLink(pages, t)}
                                    sign={OrderOnward.KeepShopping}
                                />
                            </OrderTiles>
                        </nav>
                    </PageCard>
                </div>
            </div>
        </Panel>
    );
}
