import { amountText } from '@minomarkt/shared/amounts';
import { dayOf } from '@minomarkt/shared/dates';
import type { Account } from '@minomarkt/shared/shapes/account';
import type { OrderView } from '@minomarkt/shared/shapes/order';
import type { ReactNode } from 'react';

import { DrawingName } from '~/components/drawings/names';
import { Bars } from '~/components/motion/bars';
import { Digits } from '~/components/motion/digits';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { OrderPageLink } from '~/components/page/order-page-link';
import { Parts } from '~/components/page/parts';
import { pickupDayText, pickupTimeText } from '~/features/account/dates';
import {
    AccountDrawing,
    DrawingShadow,
} from '~/features/account/frame/account-drawing';
import { titleOfOrder } from '~/features/account/frame/order-title';
import { OrderAction } from '~/features/account/orders/order-action';
import {
    OrderStepToTake,
    photosOf,
    piecesText,
    stateLabel,
    stepToTake,
} from '~/features/account/orders/order-summary';
import { differenceText, type OrderAround, orderState } from '~/features/order';
import { dateText } from '~/lib/dutch';
import { cn } from '~/lib/utils';

import { OrderPhotos } from './order-photos';

const CARD =
    'relative mt-[calc(14px+var(--account-room)*0.052)] grid gap-[calc(9px+var(--account-room)*0.04)] rounded-[28px] bg-white px-4 py-[calc(12px+var(--account-room)*0.04)] min-[561px]:grid-cols-[minmax(0,1fr)_270px] desktop:mt-[calc(16px+var(--account-room)*0.084)] desktop:grid-cols-[minmax(0,1fr)_auto] desktop:items-center desktop:gap-10 desktop:rounded-[44px] desktop:py-[calc(22px+var(--account-room)*0.06)] desktop:pr-12 desktop:pl-14 narrow:p-10';

const NEXT = 'bg-primary-950 text-white focus-on-dark';

const NEW =
    'pt-[calc(91px+var(--account-room)*0.144)] desktop:pt-[calc(22px+var(--account-room)*0.06)] narrow:pt-10';

const BODY =
    'relative z-1 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-8 min-[1181px]:grid low:grid';

const TITLE =
    'col-span-full text-[calc(27px+var(--account-room)*0.032)] leading-[0.95] font-extrabold tracking-[-0.03em] desktop:text-[min(clamp(40px,5vw,72px),40px+var(--account-room)*0.11)]';

const DAY =
    'block text-[23px] leading-[1.1] font-extrabold tracking-[-0.02em] desktop:text-[min(clamp(26px,2.6vw,38px),26px+var(--account-room)*0.04)]';

const TIME =
    'mt-1 block text-[clamp(34px,12.1vw,52px)] leading-[0.95] font-extrabold tracking-[-0.045em] whitespace-nowrap tabular-nums desktop:mt-[calc(2px+var(--account-room)*0.02)] desktop:text-[min(clamp(52px,8.6vw,132px),72px+var(--account-room)*0.2)]';

const DETAILS =
    'mt-[9px] text-[16px] desktop:mt-3.5 desktop:text-[19px] [&_span]:whitespace-normal [&_strong]:font-bold';

const ACTION =
    'mt-[calc(9px+var(--account-room)*0.032)] h-[calc(var(--spacing-size-44-50)+var(--account-room)*0.032)] w-full desktop:mt-[calc(12px+var(--account-room)*0.053)] desktop:h-[calc(52px+var(--account-room)*0.027)] desktop:w-auto';

const BURGER =
    'absolute inset-x-0 top-0 h-[104px] desktop:relative desktop:inset-auto desktop:h-auto desktop:min-h-[calc(190px+var(--account-room)*0.37)] desktop:w-[clamp(300px,33vw,480px)] desktop:self-stretch [&_svg]:absolute [&_svg]:-top-[22px] [&_svg]:-right-2.5 [&_svg]:h-auto [&_svg]:w-[min(50%,240px)] desktop:[&_svg]:-top-32 desktop:[&_svg]:-right-6 desktop:[&_svg]:w-[78%] [@media(max-width:800px)_and_(max-height:700px)]:[&_svg]:w-2/5';

interface FirstCardProps {
    readonly beat: number | undefined;
}

interface OrderCardProps extends FirstCardProps {
    readonly around: OrderAround;
    readonly order: OrderView;
}

function FirstCard({
    beat,
    children,
    className,
}: FirstCardProps & {
    readonly children: ReactNode;
    readonly className?: string;
}) {
    return (
        <Enter
            beat={beat}
            className={cn(CARD, className)}
            effect={EntranceEffect.Card}
            render={<article />}
        >
            {children}
        </Enter>
    );
}

function NextPickup({
    around,
    beat,
    order,
    pickup,
}: OrderCardProps & {
    readonly pickup: NonNullable<OrderView['pickup']>;
}) {
    const difference = differenceText(order);
    const { steps } = orderState(order, around);

    return (
        <FirstCard beat={beat} className={NEXT}>
            <div className={BODY}>
                <h2 className="col-span-full">
                    <span className={DAY}>
                        {pickupDayText(pickup.day, dayOf(new Date()))}
                    </span>{' '}
                    <span className={TIME}>
                        <Digits>{pickupTimeText(pickup)}</Digits>
                    </span>
                </h2>
                {steps.length > 0 && (
                    <div className="col-span-full mt-[calc(11px+var(--account-room)*0.024)] max-w-[560px] desktop:mt-[calc(14px+var(--account-room)*0.06)]">
                        <Bars
                            filled={
                                steps.filter(
                                    ({ isCurrent, isDone }) =>
                                        isCurrent || isDone,
                                ).length
                            }
                            total={steps.length}
                        />
                    </div>
                )}
                <p className={DETAILS}>
                    <strong>{stateLabel(order, around)}</strong>
                    <Parts
                        parts={[
                            `#${order.number}`,
                            piecesText(order),
                            amountText(order.amounts.total.netCents),
                        ]}
                    />
                    {difference !== null && (
                        <strong className="block">{difference}</strong>
                    )}
                </p>
                <OrderAction className={ACTION} isWhite order={order} />
            </div>
            <OrderPhotos photos={photosOf(order)} />
        </FirstCard>
    );
}

function LatestOrder({ around, beat, order }: OrderCardProps) {
    const difference = differenceText(order);
    const step = stepToTake(order);
    const { pickup, placedAt } = order;
    const total = amountText(order.amounts.total.netCents);
    const isFollowed = step === OrderStepToTake.Follow && pickup !== null;

    return (
        <FirstCard beat={beat}>
            <div className={BODY}>
                <h2 className={TITLE}>
                    {step === OrderStepToTake.Again
                        ? 'Bestel dit opnieuw'
                        : stateLabel(order, around)}
                </h2>
                <p className={DETAILS}>
                    <strong>{titleOfOrder(order).full}</strong>
                    <Parts
                        parts={
                            isFollowed
                                ? [
                                      `Afhalen: ${pickupDayText(pickup.day, dayOf(new Date()))}`,
                                      pickupTimeText(pickup),
                                      total,
                                  ]
                                : [`Besteld op ${dateText(placedAt)}`, total]
                        }
                    />
                    {difference !== null && (
                        <strong className="block">{difference}</strong>
                    )}
                </p>
                <OrderAction className={ACTION} order={order} />
            </div>
            <OrderPhotos photos={photosOf(order)} />
        </FirstCard>
    );
}

function NoOrders({ beat }: FirstCardProps) {
    return (
        <FirstCard beat={beat} className={NEW}>
            <div className={BODY}>
                <h2 className={TITLE}>Nog geen bestellingen</h2>
                <OrderPageLink className={ACTION}>Eten bestellen</OrderPageLink>
            </div>
            <AccountDrawing
                className={BURGER}
                name={DrawingName.AccountBurger}
                shadow={DrawingShadow.Large}
            />
        </FirstCard>
    );
}

interface FirstOrderProps extends FirstCardProps {
    readonly account: Pick<Account, 'lastOrders' | 'nextOrder'>;
    readonly around: OrderAround;
}

export function FirstOrder({ account, around, beat }: FirstOrderProps) {
    const { lastOrders, nextOrder } = account;
    const [latest] = lastOrders;

    if (nextOrder?.pickup) {
        return (
            <NextPickup
                around={around}
                beat={beat}
                order={nextOrder}
                pickup={nextOrder.pickup}
            />
        );
    }
    return latest === undefined ? (
        <NoOrders beat={beat} />
    ) : (
        <LatestOrder around={around} beat={beat} order={latest} />
    );
}
