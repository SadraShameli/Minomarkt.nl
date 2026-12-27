import type { OrderView } from '@minomarkt/shared/shapes/order';
import type { CompanyForSite } from '@minomarkt/shared/shapes/site-settings';
import type { ReactNode } from 'react';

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
import { ReceiptLinks } from '~/features/receipt';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

import { KeepLink } from './keep-link';
import { OrderAmounts } from './order-amounts';
import {
    OrderButtonItems,
    type UsableButton,
    usableButtons,
} from './order-buttons';
import { OrderDrawing } from './order-drawing';
import { OrderLines } from './order-lines';
import { OrderLink, type OrderPlaces, shoppingLink } from './order-links';
import {
    OrderExtra,
    type OrderExtraLine,
    type OrderStateView,
} from './order-state';
import { OrderSteps } from './order-steps';
import { CoolingOffNote } from './pay/order-conditions';

const GAP = 'grid grid-cols-[minmax(0,1fr)] gap-3.5 desktop:gap-6';

const CORNERS = 'rounded-[24px] desktop:data-[size=default]:rounded-[32px]';

const MAP =
    'h-size-258-300 rounded-none desktop:h-size-258-300 narrow:h-size-258-300 large-text:h-size-258-300';

const OWN_ORDERS = {
    title: 'Bekijk mijn bestellingen',
    url: accountAddress(AccountSection.Orders),
};

const POINTS: ReadonlySet<OrderExtra> = new Set([
    OrderExtra.PointsEarned,
    OrderExtra.PointsExpected,
    OrderExtra.PointsGivenBack,
    OrderExtra.PointsInvitation,
    OrderExtra.PointsTakenOff,
]);

const COIN =
    'size-size-44-52 drop-shadow-[0_10px_9px] drop-shadow-primary-950/26';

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
    return (
        <PageCard>
            <div className="flex flex-wrap items-center justify-between gap-x-space-23-28 gap-y-space-12-14">
                <p className="max-w-[40em] text-pretty">{unbroken(text)}</p>
                <OrderButtonItems
                    buttons={usableButtons(buttons, places)}
                    order={places.order}
                />
            </div>
        </PageCard>
    );
}

function PlaceCard({
    address: { city, locality, postcode, street },
}: Pick<CompanyForSite, 'address'>) {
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
                    <strong className="text-18-20 font-bold">
                        {unbroken(`${street}, ${postcode} ${city}`)}
                    </strong>
                </p>
                {locality !== '' && (
                    <p>{unbroken(`Parkeren is gratis bij ${locality}.`)}</p>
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
    return (
        extras.length > 0 && (
            <PageCard title="Mino Punten">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-space-14-16">
                    <div className="grid gap-1.5">
                        {extras.map(({ kind, text }) => (
                            <p key={kind}>{unbroken(text)}</p>
                        ))}
                    </div>
                    <span aria-hidden>
                        <OrderDrawing
                            className={COIN}
                            name={DrawingName.Coin}
                        />
                    </span>
                </div>
                <OrderButtonItems
                    buttons={usableButtons(
                        extras.flatMap(({ buttons }) => buttons),
                        places,
                    )}
                    isAllText
                    order={places.order}
                />
            </PageCard>
        )
    );
}

function CollectorCard({
    collector: { name, phone },
}: {
    readonly collector: NonNullable<OrderView['collector']>;
}) {
    return (
        <PageCard title="Wie haalt op">
            <p className="wrap-anywhere">{name}</p>
            {phone !== '' && <p>{phone}</p>}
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
    const points = extras.filter(({ kind }) => POINTS.has(kind));
    const others = extras.filter(
        ({ kind }) => kind !== OrderExtra.TimeChanged && !POINTS.has(kind),
    );
    return (
        <Panel className={cn(GAP, 'content-start')} tone={PanelTone.Light}>
            {linkToKeep !== null && (
                <PageCard title="Bewaar je link">
                    <KeepLink address={linkToKeep} />
                </PageCard>
            )}
            {others.map((extra) => (
                <ExtraCard extra={extra} key={extra.kind} places={places} />
            ))}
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
                <PageCard isLarge title="Jouw bestelling">
                    <OrderLines view={view} />
                    <div className="mt-space-16-18 border-t-2 border-primary-200 pt-space-16-18">
                        <OrderAmounts view={view} />
                    </div>
                    <div className="mt-space-16-18 text-16-17 leading-[1.4]">
                        <CoolingOffNote
                            answer={view.coolingOff}
                            contact={company}
                        />
                    </div>
                </PageCard>
                <div className={GAP}>
                    <PlaceCard address={company.address} />
                    {view.note !== '' && (
                        <PageCard title="Opmerkingen">
                            <p className="wrap-anywhere whitespace-pre-line">
                                {view.note}
                            </p>
                        </PageCard>
                    )}
                    {view.collector !== null && (
                        <CollectorCard collector={view.collector} />
                    )}
                    {view.receivedAt !== null && (
                        <PageCard title="Bonnen">
                            <ReceiptLinks
                                orderKey={places.order.key}
                                order={view}
                            />
                        </PageCard>
                    )}
                    <PointsCard extras={points} places={places} />
                    <PageCard>
                        <nav
                            aria-label="Verder"
                            className="grid justify-items-start gap-0.5"
                        >
                            {isSignedIn && <OrderLink link={OWN_ORDERS} />}
                            <OrderButtonItems
                                buttons={buttons}
                                isAllText
                                order={places.order}
                            />
                            <OrderLink link={shoppingLink(places.pages)} />
                        </nav>
                    </PageCard>
                </div>
            </div>
        </Panel>
    );
}
