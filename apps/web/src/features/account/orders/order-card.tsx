import type { Photo as DishPhoto } from '@minomarkt/shared/shapes/catalogue';
import { Clock } from 'lucide-react';

import { Bars } from '~/components/motion/bars';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { PhotoOpens } from '~/components/motion/photo-opens';
import { Parts } from '~/components/page/parts';
import { Photo } from '~/components/photo/photo';
import { OrderTitle } from '~/features/account/frame/order-title';
import { orderAddress } from '~/features/account/frame/sections';
import { PickupDay } from '~/features/account/pickup-day';
import { Link } from '~/lib/i18n/navigation';
import { cn } from '~/lib/utils';

import { OrderAction } from './order-action';
import type { ShownOrder } from './shown-orders';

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
    readonly order: ShownOrder;
    readonly pickupLabel: string;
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

function StateLine({
    order: { isInHand, pickup, state },
    pickupLabel,
}: OrderCardProps) {
    const moment =
        pickup === null
            ? []
            : [<PickupDay key="day" {...pickup.day} />, pickup.clock];

    if (!isInHand) {
        return (
            <p className={DETAILS}>
                <Parts parts={[state, ...moment]} />
            </p>
        );
    }
    return (
        pickup && (
            <p className={cn(DETAILS, 'flex items-baseline gap-[7px]')}>
                <Clock className="relative top-[0.2em] size-size-18-19 flex-none" />
                <span className="sr-only">{pickupLabel} </span>
                <Parts parts={moment} />
            </p>
        )
    );
}

function Progress({ steps }: Pick<ShownOrder, 'steps'>) {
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

export function OrderCard({ order, pickupLabel }: OrderCardProps) {
    const {
        difference,
        isInHand: isOpen,
        number,
        numberText,
        photos: [photo],
        pieces,
        placedAt,
        steps,
        title,
        total,
    } = order;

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
                        <OrderTitle title={title} />
                    </Link>
                </h2>
                <p className={DETAILS}>
                    <Parts parts={[numberText, ...placedAt]} />
                </p>
                <StateLine order={order} pickupLabel={pickupLabel} />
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
                    {total}
                </strong>
                <span className={isOpen ? 'desktop:mt-2 desktop:block' : ''}>
                    {pieces}
                </span>
            </p>
            {isOpen && <Progress steps={steps} />}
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
