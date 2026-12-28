import { amountText } from '@minomarkt/shared/amounts';
import { dateText } from '@minomarkt/shared/format';
import type { AccountOverview } from '@minomarkt/shared/shapes/account';
import type { Photo as DishPhoto } from '@minomarkt/shared/shapes/catalogue';
import type { OrderView } from '@minomarkt/shared/shapes/order';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import {
    DrawingShadow,
    NamedDrawing,
} from '~/components/drawings/named-drawing';
import { DrawingName } from '~/components/drawings/names';
import { Bars } from '~/components/motion/bars';
import { Digits } from '~/components/motion/digits';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { PhotoOpens } from '~/components/motion/photo-opens';
import { OrderPageLink } from '~/components/page/order-page-link';
import { Parts } from '~/components/page/parts';
import { Photo } from '~/components/photo/photo';
import { pickupDayTexts } from '~/features/account/dates';
import { titleOfOrder } from '~/features/account/frame/order-title';
import { orderNumberText } from '~/features/account/order-number';
import { OrderAction } from '~/features/account/orders/order-action';
import {
    OrderStepToTake,
    photosOf,
    piecesText,
    stateLabel,
    stepToTake,
} from '~/features/account/orders/order-summary';
import { PickupDay } from '~/features/account/pickup-day';
import { differenceText, type OrderAround, orderState } from '~/features/order';
import { pickupClockText } from '~/lib/dutch';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

const ROW =
    'order-first grid grid-cols-3 gap-2 [--photo-height:calc(190px+var(--account-room)*0.55)] smallest:hidden min-[561px]:order-none min-[561px]:self-center desktop:w-[min(34vw,500px,var(--photo-height)*2)] desktop:grid-cols-2 desktop:gap-3 [@media(max-width:560px)_and_(max-height:700px)]:grid-cols-[repeat(3,44px)]!';

const SHAPES: Readonly<Record<number, string>> = {
    1: 'max-desktop:grid-cols-2 desktop:w-[min(34vw,500px,var(--photo-height))] desktop:grid-cols-1',
    2: 'max-desktop:grid-cols-2',
    3: 'desktop:w-[min(34vw,500px,var(--photo-height)*1.5)] desktop:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]',
};

const PHOTO =
    'relative block aspect-square overflow-clip [--photo-corner:17px] desktop:[--photo-corner:28px] [@media(max-width:560px)_and_(max-height:700px)]:[--photo-corner:14px]';

const BIG_SIZES = '(max-width: 50em) 120px, 320px';
const SMALL_SIZES = '(max-width: 50em) 120px, 160px';

function OrderPhotos({ photos }: { readonly photos: readonly DishPhoto[] }) {
    const isTrio = photos.length === 3;

    return (
        photos.length > 0 && (
            <div aria-hidden className={cn(ROW, SHAPES[photos.length])}>
                {photos.map((photo, place) => {
                    const isBeside = isTrio && place > 0;
                    return (
                        <PhotoOpens
                            className={cn(
                                PHOTO,
                                isTrio && place === 0 && 'desktop:row-span-2',
                                isBeside &&
                                    'desktop:aspect-auto desktop:h-0 desktop:min-h-full',
                            )}
                            key={photo.id}
                            order={place}
                        >
                            <Photo
                                boxShape={1}
                                isEarly
                                isFirst={place === 0}
                                photo={{ ...photo, alternativeText: '' }}
                                sizes={isBeside ? SMALL_SIZES : BIG_SIZES}
                            />
                        </PhotoOpens>
                    );
                })}
            </div>
        )
    );
}

const CARD =
    'relative mt-[calc(14px+var(--account-room)*0.052)] grid gap-[calc(9px+var(--account-room)*0.04)] rounded-[24px] bg-white px-4 py-[calc(12px+var(--account-room)*0.04)] min-[561px]:grid-cols-[minmax(0,1fr)_270px] desktop:mt-[calc(16px+var(--account-room)*0.084)] desktop:grid-cols-[minmax(0,1fr)_auto] desktop:items-center desktop:gap-10 desktop:rounded-[32px] desktop:py-[calc(22px+var(--account-room)*0.06)] desktop:pe-12 desktop:ps-14 narrow:p-10';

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
    'absolute inset-x-0 top-0 h-[104px] desktop:relative desktop:inset-auto desktop:h-auto desktop:min-h-[calc(190px+var(--account-room)*0.37)] desktop:w-[clamp(300px,33vw,480px)] desktop:self-stretch [&_svg]:absolute [&_svg]:-top-[22px] [&_svg]:-end-2.5 [&_svg]:h-auto [&_svg]:w-[min(50%,240px)] desktop:[&_svg]:-top-32 desktop:[&_svg]:-end-6 desktop:[&_svg]:w-[78%] [@media(max-width:800px)_and_(max-height:700px)]:[&_svg]:w-2/5';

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
    const locale = useLocale();
    const t = useTranslations('account');
    const difference = differenceText(order, around);
    const { steps } = orderState(order, around);

    return (
        <FirstCard beat={beat} className={NEXT}>
            <div className={BODY}>
                <h2 className="col-span-full">
                    <span className={DAY}>
                        <PickupDay
                            {...pickupDayTexts(t, {
                                day: pickup.day,
                                locale,
                            })}
                        />
                    </span>{' '}
                    <span className={TIME}>
                        <Digits>{pickupClockText(pickup, locale)}</Digits>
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
                            orderNumberText(order.number, locale),
                            piecesText(t, order),
                            amountText(order.amounts.total.netCents, {
                                locale,
                            }),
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
    const locale = useLocale();
    const t = useTranslations('account');
    const difference = differenceText(order, around);
    const step = stepToTake(order);
    const { pickup, placedAt } = order;
    const total = amountText(order.amounts.total.netCents, { locale });
    const isFollowed = step === OrderStepToTake.Follow && pickup !== null;

    return (
        <FirstCard beat={beat}>
            <div className={BODY}>
                <h2 className={TITLE}>
                    {step === OrderStepToTake.Again
                        ? t('overview.again')
                        : stateLabel(order, around)}
                </h2>
                <p className={DETAILS}>
                    <strong>{titleOfOrder(t, order, locale).full}</strong>
                    <Parts
                        parts={
                            isFollowed
                                ? [
                                      <PickupDay
                                          key="day"
                                          {...pickupDayTexts(
                                              t,
                                              { day: pickup.day, locale },
                                              (day) =>
                                                  unbroken(
                                                      t('overview.pickup', {
                                                          day,
                                                      }),
                                                  ),
                                          )}
                                      />,
                                      pickupClockText(pickup, locale),
                                      total,
                                  ]
                                : [
                                      t('overview.ordered', {
                                          date: dateText(placedAt, locale),
                                      }),
                                      total,
                                  ]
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
    const t = useTranslations('account');

    return (
        <FirstCard beat={beat} className={NEW}>
            <div className={BODY}>
                <h2 className={cn(TITLE, 'max-desktop:max-w-[56%]')}>
                    {t('orders.empty')}
                </h2>
                <OrderPageLink className={ACTION}>
                    {t('frame.order')}
                </OrderPageLink>
            </div>
            <NamedDrawing
                className={BURGER}
                name={DrawingName.AccountBurger}
                shadow={DrawingShadow.Large}
            />
        </FirstCard>
    );
}

interface FirstOrderProps extends FirstCardProps {
    readonly around: OrderAround;
    readonly orders: Pick<AccountOverview, 'lastOrders' | 'nextOrder'>;
}

export function FirstOrder({ around, beat, orders }: FirstOrderProps) {
    const { lastOrders, nextOrder } = orders;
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
