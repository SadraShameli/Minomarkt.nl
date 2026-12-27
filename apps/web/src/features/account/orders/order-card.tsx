import { amountText } from '@minomarkt/shared/amounts';
import { dayOf, timeOf } from '@minomarkt/shared/dates';
import { dateText } from '@minomarkt/shared/format';
import type { OrderView } from '@minomarkt/shared/shapes/order';
import { Clock } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { Bars } from '~/components/motion/bars';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { PhotoOpens } from '~/components/motion/photo-opens';
import { Parts } from '~/components/page/parts';
import { Photo } from '~/components/photo/photo';
import { pickupDayText } from '~/features/account/dates';
import { OrderTitle, titleOfOrder } from '~/features/account/frame/order-title';
import { orderAddress } from '~/features/account/frame/sections';
import { orderNumberText } from '~/features/account/order-number';
import { differenceText, type OrderAround, orderState } from '~/features/order';
import { pickupClockText } from '~/lib/dutch';
import { Link } from '~/lib/i18n/navigation';
import { cn } from '~/lib/utils';

import { OrderAction } from './order-action';
import { isInHand, photosOf, piecesText, stateLabel } from './order-summary';

const CARD =
    'relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-space-11-12 rounded-[24px] px-4 pt-3.5 pb-4 has-[h2_a:focus-visible]:outline-3 has-[h2_a:focus-visible]:outline-offset-3 has-[h2_a:focus-visible]:outline-primary-700';

const ENDED =
    'bg-white desktop:grid-cols-[344px_minmax(0,1fr)_auto_auto] desktop:gap-x-9 desktop:rounded-[36px] desktop:py-5 desktop:pe-8 desktop:ps-5 narrow:grid-cols-[214px_minmax(0,1fr)_auto_auto] narrow:gap-x-5 narrow:pe-7 tablet:grid-cols-[214px_minmax(0,1fr)_auto] tablet:gap-y-2.5';

const OPEN =
    'bg-primary-950 text-white focus-on-dark desktop:grid-cols-[332px_minmax(0,1fr)_auto] desktop:items-end desktop:gap-x-9 desktop:gap-y-8 desktop:rounded-[40px] desktop:py-8 desktop:pe-10 desktop:ps-8 desktop:has-[+[data-ended]]:mb-3 narrow:grid-cols-[202px_minmax(0,1fr)_minmax(70px,auto)_auto] narrow:gap-6 narrow:p-7';

const LINK =
    "outline-none after:absolute after:inset-0 after:rounded-corner-31-36 after:content-['']";

const DETAILS = 'mt-[5px] text-[15px] desktop:mt-2 desktop:text-[18px]';

const TOTAL =
    'block text-[21px] leading-[1.1] font-extrabold tracking-[-0.02em]';

const SMALL_PHOTO =
    'relative block size-[68px] flex-none overflow-clip [--photo-corner:16px] desktop:size-26 desktop:[--photo-corner:22px] narrow:size-24';

const BIG_PHOTO =
    'desktop:aspect-square desktop:size-auto desktop:[--photo-corner:24px] narrow:size-auto narrow:[--photo-corner:18px]';

const BIG_ROW: Readonly<Record<number, string>> = {
    1: 'desktop:grid desktop:grid-cols-1',
    2: 'desktop:grid desktop:grid-cols-2',
    3: 'desktop:grid desktop:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] narrow:grid-cols-2',
};

interface OrderCardProps {
    readonly around: OrderAround;
    readonly order: OrderView;
}

function CardPhotos({
    isOpen,
    order,
}: Pick<OrderCardProps, 'order'> & { readonly isOpen: boolean }) {
    const photos = photosOf(order);

    return (
        <div
            aria-hidden
            className={cn(
                'col-span-full empty:max-desktop:hidden desktop:col-span-1',
                isOpen
                    ? 'desktop:row-span-2 desktop:self-center'
                    : 'tablet:row-span-2',
            )}
        >
            {photos.length > 0 && (
                <div
                    className={cn(
                        'flex gap-2 desktop:gap-2.5',
                        isOpen && BIG_ROW[photos.length],
                        isOpen && 'desktop:gap-3 narrow:gap-2',
                    )}
                >
                    {photos.map((photo, place) => (
                        <PhotoOpens
                            className={cn(
                                SMALL_PHOTO,
                                isOpen && BIG_PHOTO,
                                place === 2 && 'narrow:hidden',
                                isOpen &&
                                    photos.length === 3 &&
                                    (place === 0
                                        ? 'min-[1181px]:row-span-2'
                                        : 'min-[1181px]:aspect-auto min-[1181px]:h-0 min-[1181px]:min-h-full'),
                            )}
                            key={photo.id}
                            order={place}
                        >
                            <Photo
                                boxShape={1}
                                isEarly={isOpen}
                                isFirst={isOpen && place === 0}
                                photo={{ ...photo, alternativeText: '' }}
                                sizes={
                                    isOpen
                                        ? '(max-width: 50em) 68px, 320px'
                                        : '(max-width: 50em) 68px, 104px'
                                }
                            />
                        </PhotoOpens>
                    ))}
                </div>
            )}
        </div>
    );
}

function StateLine({ around, order }: OrderCardProps) {
    const locale = useLocale();
    const t = useTranslations('account');
    const { pickup } = order;
    const today = dayOf(new Date());

    if (!isInHand(order)) {
        return (
            <p className={DETAILS}>
                <Parts
                    parts={[
                        stateLabel(order, around),
                        ...(pickup === null
                            ? []
                            : [
                                  pickupDayText(t, {
                                      day: pickup.day,
                                      locale,
                                      today,
                                  }),
                                  pickupClockText(pickup, locale),
                              ]),
                    ]}
                />
            </p>
        );
    }
    return (
        pickup && (
            <p className={cn(DETAILS, 'flex items-baseline gap-[7px]')}>
                <Clock className="relative top-[0.2em] size-size-18-19 flex-none" />
                <span className="sr-only">{t('orders.pickupMoment')} </span>
                <Parts
                    parts={[
                        pickupDayText(t, { day: pickup.day, locale, today }),
                        pickupClockText(pickup, locale),
                    ]}
                />
            </p>
        )
    );
}

function Progress({ around, order }: OrderCardProps) {
    const { steps } = orderState(order, around);

    return (
        <div className="@container col-span-full mt-3.5 desktop:col-span-1 desktop:mt-0">
            <Bars
                filled={
                    steps.filter(({ isCurrent, isDone }) => isCurrent || isDone)
                        .length
                }
                total={steps.length}
            />
            <ol className="mt-2 text-15-16 text-primary-300 @min-[640px]:mt-space-11-12 @min-[640px]:grid @min-[640px]:grid-cols-4 @min-[640px]:gap-2 @min-[640px]:text-16-17 @min-[640px]:leading-[1.2]">
                {steps.map(({ isCurrent, label }) => (
                    <li
                        aria-current={isCurrent ? 'step' : undefined}
                        className={
                            isCurrent
                                ? 'text-white'
                                : 'hidden @min-[640px]:block'
                        }
                        key={label}
                    >
                        {label}
                    </li>
                ))}
            </ol>
        </div>
    );
}

export function OrderCard({ around, order }: OrderCardProps) {
    const locale = useLocale();
    const t = useTranslations('account');
    const { amounts, number, placedAt } = order;
    const difference = differenceText(order, around);
    const isOpen = isInHand(order);

    return (
        <Enter
            className={cn(CARD, isOpen ? OPEN : ENDED)}
            data-ended={isOpen ? undefined : ''}
            effect={EntranceEffect.Card}
            render={<li />}
        >
            <CardPhotos isOpen={isOpen} order={order} />
            <div
                className={cn(
                    'col-span-full mt-[11px] min-w-0 desktop:col-span-1 desktop:mt-0',
                    isOpen
                        ? 'desktop:self-start narrow:col-span-2'
                        : 'tablet:row-span-2',
                )}
            >
                <h2
                    className={cn(
                        'text-[21px] leading-[1.05] font-extrabold tracking-[-0.02em]',
                        isOpen
                            ? 'desktop:text-[clamp(30px,2.8vw,40px)]'
                            : 'desktop:text-[28px]',
                    )}
                >
                    <Link className={LINK} href={orderAddress(number)}>
                        <OrderTitle title={titleOfOrder(t, order, locale)} />
                    </Link>
                </h2>
                <p className={DETAILS}>
                    <Parts
                        parts={[
                            orderNumberText(number, locale),
                            dateText(placedAt, locale),
                            timeOf(new Date(placedAt)),
                        ]}
                    />
                </p>
                <StateLine around={around} order={order} />
                {difference !== null && (
                    <p className={cn(DETAILS, 'font-bold')}>{difference}</p>
                )}
            </div>
            <p
                className={cn(
                    'mt-3.5 text-[15px] desktop:mt-0 desktop:min-w-23 desktop:text-end desktop:text-[18px]',
                    isOpen
                        ? 'max-desktop:order-1 desktop:self-start'
                        : 'tablet:self-end',
                )}
            >
                <strong
                    className={cn(
                        TOTAL,
                        isOpen
                            ? 'desktop:text-[clamp(30px,2.8vw,40px)]'
                            : 'desktop:text-[28px]',
                    )}
                >
                    {amountText(amounts.total.netCents, { locale })}
                </strong>
                <span className={isOpen ? 'desktop:mt-2 desktop:block' : ''}>
                    {piecesText(t, order)}
                </span>
            </p>
            {isOpen && <Progress around={around} order={order} />}
            <div
                className={cn(
                    'relative mt-3.5 max-desktop:order-2 max-[349px]:col-span-full desktop:mt-0 desktop:*:min-w-[134px]',
                    isOpen
                        ? 'narrow:col-span-2'
                        : 'tablet:col-start-3 tablet:self-start',
                )}
            >
                <OrderAction isShort={!isOpen} isWhite={isOpen} order={order} />
            </div>
        </Enter>
    );
}
