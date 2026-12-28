import type { OrderView } from '@minomarkt/shared/shapes/order';
import type { CompanyForSite } from '@minomarkt/shared/shapes/site-settings';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import {
    DrawingShadow,
    NamedDrawing,
} from '~/components/drawings/named-drawing';
import { DrawingName } from '~/components/drawings/names';
import { ShopMap } from '~/components/map/shop-map';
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

import { KeepLink } from './keep-link';
import { OrderAmounts } from './order-amounts';
import {
    OrderButtonItems,
    type UsableButton,
    usableButtons,
} from './order-buttons';
import { OrderLines } from './order-lines';
import { type OrderPlaces, shoppingLink } from './order-links';
import {
    OrderExtra,
    type OrderExtraLine,
    type OrderStateView,
} from './order-state';
import { OrderSteps } from './order-steps';
import { OrderOnward, OrderTile, OrderTiles } from './order-tile';

const GAP = 'grid grid-cols-[minmax(0,1fr)] gap-3.5 desktop:gap-6';

const CORNERS = 'rounded-[24px] desktop:data-[size=default]:rounded-[32px]';

const MAP =
    'h-size-258-300 rounded-none desktop:h-size-258-300 narrow:h-size-258-300 large-text:h-size-258-300';

const POINTS: ReadonlySet<OrderExtra> = new Set([
    OrderExtra.PointsEarned,
    OrderExtra.PointsExpected,
    OrderExtra.PointsGivenBack,
    OrderExtra.PointsInvitation,
    OrderExtra.PointsTakenOff,
]);

interface OrderCardsProps {
    readonly buttons: readonly UsableButton[];
    readonly company: Pick<CompanyForSite, 'address' | 'email' | 'phone'>;
    readonly isSignedIn: boolean;
    readonly linkToKeep: string | null;
    readonly places: OrderPlaces;
    readonly state: OrderStateView;
    readonly view: OrderView;
}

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
    places,
}: {
    readonly extra: OrderExtraLine;
    readonly places: OrderPlaces;
}) {
    const usable = usableButtons(buttons, places);

    return (
        <PageCard>
            <p className="max-w-[40em] text-pretty">{unbroken(text)}</p>
            {usable.length > 0 && (
                <div className="mt-space-12-14">
                    <OrderTiles>
                        <OrderButtonItems
                            buttons={usable}
                            order={places.order}
                        />
                    </OrderTiles>
                </div>
            )}
        </PageCard>
    );
}

function PlaceCard({
    address: { city, locality, postcode, street },
}: Pick<CompanyForSite, 'address'>) {
    const t = useTranslations('order.cards');

    return (
        <Card
            className={cn(
                CORNERS,
                'gap-0 overflow-hidden p-0 desktop:data-[size=default]:p-0',
            )}
        >
            <ShopMap className={MAP} />
            <div className="px-4 pt-4 pb-4.5 desktop:px-9 desktop:pt-5.5 desktop:pb-6.5">
                <p>
                    <strong className="text-18-20 font-bold" dir="ltr">
                        {unbroken(`${street}, ${postcode} ${city}`)}
                    </strong>
                </p>
                {locality !== '' && (
                    <p>{unbroken(t('parking', { place: locality }))}</p>
                )}
            </div>
        </Card>
    );
}

function PointsCard({
    extras,
    places,
}: {
    readonly extras: readonly OrderExtraLine[];
    readonly places: OrderPlaces;
}) {
    const t = useTranslations('common.amounts');
    const usable = usableButtons(
        extras.flatMap(({ buttons }) => buttons),
        places,
    );

    return (
        extras.length > 0 && (
            <PageCard title={t('points')}>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-space-14-16">
                    <div className="grid gap-1.5">
                        {extras.map(({ kind, text }) => (
                            <p key={kind}>{unbroken(text)}</p>
                        ))}
                    </div>
                    <NamedDrawing
                        className="[&>svg]:size-size-44-52"
                        name={DrawingName.Coin}
                        shadow={DrawingShadow.Small}
                    />
                </div>
                {usable.length > 0 && (
                    <div className="mt-space-12-14">
                        <OrderTiles>
                            <OrderButtonItems
                                buttons={usable}
                                isAllTiles
                                order={places.order}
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
    readonly collector: NonNullable<OrderView['collector']>;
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
    buttons,
    company,
    isSignedIn,
    linkToKeep,
    places,
    state: { extras, steps },
    view,
}: OrderCardsProps) {
    const t = useTranslations('order');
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
                        <ExtraCard extra={extra} key={extra.kind} places={places} />
                    ))}
                    <PageCard isLarge title={t('cards.order')}>
                        <OrderLines view={view} />
                        <div className="mt-space-16-18 border-t-2 border-primary-200 pt-space-16-18">
                            <OrderAmounts view={view} />
                        </div>
                    </PageCard>
                </div>
                <div className={GAP}>
                    <PlaceCard address={company.address} />
                    {view.note !== '' && (
                        <PageCard title={t('cards.note')}>
                            <p
                                className="wrap-anywhere whitespace-pre-line"
                                dir="auto"
                            >
                                {view.note}
                            </p>
                        </PageCard>
                    )}
                    {view.collector !== null && (
                        <CollectorCard collector={view.collector} />
                    )}
                    <PointsCard extras={points} places={places} />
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
                                    order={places.order}
                                />
                                <OrderTile
                                    link={shoppingLink(places.pages, t)}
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
