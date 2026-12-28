import { amountText } from '@minomarkt/shared/amounts';
import { timeOf } from '@minomarkt/shared/dates';
import { dateText } from '@minomarkt/shared/format';
import type { Photo as DishPhoto } from '@minomarkt/shared/shapes/catalogue';
import type { OrderView } from '@minomarkt/shared/shapes/order';
import { Clock } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { Bars } from '~/components/motion/bars';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { PhotoOpens } from '~/components/motion/photo-opens';
import { Parts } from '~/components/page/parts';
import { Photo } from '~/components/photo/photo';
import { pickupDayTexts } from '~/features/account/dates';
import { OrderTitle, titleOfOrder } from '~/features/account/frame/order-title';
import { orderAddress } from '~/features/account/frame/sections';
import { orderNumberText } from '~/features/account/order-number';
import { PickupDay } from '~/features/account/pickup-day';
import { differenceText, type OrderAround, orderState } from '~/features/order';
import { pickupClockText } from '~/lib/dutch';
import { Link } from '~/lib/i18n/navigation';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

import { OrderAction } from './order-action';
import { isInHand, photosOf, piecesText, stateLabel } from './order-summary';

const CARD =
    'relative grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-space-11-12 rounded-[24px] px-4 pt-3.5 pb-4 has-[h2_a:focus-visible]:outline-3 has-[h2_a:focus-visible]:outline-offset-3 has-[h2_a:focus-visible]:outline-primary-700';

const ENDED =
    'bg-white desktop:grid-cols-[104px_minmax(0,1fr)_auto_auto] desktop:gap-x-7 desktop:rounded-[32px] desktop:py-5 desktop:pe-8 desktop:ps-5 narrow:grid-cols-[96px_minmax(0,1fr)_auto_auto] narrow:gap-x-5 narrow:pe-7 tablet:grid-cols-[96px_minmax(0,1fr)_auto] tablet:gap-y-2.5';

const OPEN =
    'bg-primary-950 text-white focus-on-dark desktop:grid-cols-[220px_minmax(0,1fr)_auto] desktop:items-end desktop:gap-x-9 desktop:gap-y-8 desktop:rounded-[32px] desktop:py-8 desktop:pe-10 desktop:ps-8 desktop:has-[+[data-ended]]:mb-3 narrow:grid-cols-[180px_minmax(0,1fr)_minmax(70px,auto)_auto] narrow:gap-6 narrow:p-7';

const LINK =
    "outline-none after:absolute after:inset-0 after:rounded-[24px] desktop:after:rounded-[32px] after:content-['']";

const DETAILS = 'mt-[5px] text-[15px] desktop:mt-2 desktop:text-[18px]';

const TOTAL =
    'block text-[21px] leading-[1.1] font-extrabold tracking-[-0.02em]';

const PHOTO =
    'relative block size-[68px] flex-none overflow-clip [--photo-corner:16px] desktop:size-26 desktop:[--photo-corner:22px] narrow:size-24';

const BIG_PHOTO =
    'desktop:size-55 desktop:[--photo-corner:24px] narrow:size-45';

interface OrderCardProps {
    readonly around: OrderAround;
    readonly order: OrderView;
}

function CardPhoto({
    isOpen,
    photo,
}: {
    readonly isOpen: boolean;
    readonly photo: DishPhoto | undefined;
}) {
    return (
        <div
            aria-hidden
            className={cn(
                'self-start empty:max-desktop:hidden desktop:self-center',
                isOpen ? 'desktop:row-span-2' : 'tablet:row-span-2',
            )}
        >
            {photo && (
                <PhotoOpens
                    className={cn(PHOTO, isOpen && BIG_PHOTO)}
                    order={0}
                >
                    <Photo
                        boxShape={1}
                        isEarly={isOpen}
                        isFirst={isOpen}
                        photo={{ ...photo, alternativeText: '' }}
                        sizes={
                            isOpen
                                ? '(max-width: 50em) 68px, 220px'
                                : '(max-width: 50em) 68px, 104px'
                        }
                    />
                </PhotoOpens>
            )}
        </div>
    );
}

function StateLine({ around, order }: OrderCardProps) {
    const locale = useLocale();
    const t = useTranslations('account');
    const { pickup } = order;
    const moment =
        pickup === null
            ? []
            : [
                  <PickupDay
                      key="day"
                      {...pickupDayTexts(
                          t,
                          { day: pickup.day, locale },
                          unbroken,
                      )}
                  />,
                  pickupClockText(pickup, locale),
              ];

    if (!isInHand(order)) {
        return (
            <p className={DETAILS}>
                <Parts parts={[stateLabel(order, around), ...moment]} />
            </p>
        );
    }
    return (
        pickup && (
            <p className={cn(DETAILS, 'flex items-baseline gap-[7px]')}>
                <Clock className="relative top-[0.2em] size-size-18-19 flex-none" />
                <span className="sr-only">{t('orders.pickupMoment')} </span>
                <Parts parts={moment} />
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
    const [photo] = photosOf(order);

    return (
        <Enter
            className={cn(CARD, isOpen ? OPEN : ENDED)}
            data-ended={isOpen ? undefined : ''}
            effect={EntranceEffect.Card}
            render={<li />}
        >
            <CardPhoto isOpen={isOpen} photo={photo} />
            <div
                className={cn(
                    'min-w-0 desktop:col-span-1',
                    photo ? 'col-span-2' : 'col-span-full',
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
                    'col-span-2 mt-3.5 text-[15px] desktop:col-span-1 desktop:mt-0 desktop:min-w-23 desktop:text-end desktop:text-[18px]',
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
