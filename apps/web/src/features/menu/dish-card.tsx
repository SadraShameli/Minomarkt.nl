'use client';

import type { ListName } from '@minomarkt/shared/values/measuring';
import type { DepositMode } from '@minomarkt/shared/values/order';
import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import type { MotionStyle } from '~/components/motion/timing';
import { ShortText } from '~/components/page/short-text';
import { measureTitle } from '~/components/page/title-measure';
import { Card } from '~/components/ui/card';
import { dishItem, measureOpenedCard, watchCard } from '~/features/measuring';
import { Link } from '~/lib/i18n/navigation';
import { routes } from '~/lib/routes';
import { cn } from '~/lib/utils';

import {
    canBeOrdered,
    PreorderBadge,
    SoldOutBadge,
} from './availability-badge';
import { DishCount } from './dish-count';
import { LabelPlace, PhotoLabels } from './dish-labels';
import { DishPhoto } from './dish-photo';
import { DishDiscount, DishPrice, PriceLook } from './dish-price';
import { useDishNow } from './menu-now';
import { useOrderActions } from './order-actions';
import { OrderButton } from './order-button';
import { PHOTO_SIZES, type PhotoPlace } from './photo-sizes';
import { SaveDish } from './save-dish';
import type { ShownDish } from './shown-dish';
import { useVisitor } from './visitor';

interface DishCardProps {
    readonly beat?: number;
    readonly category?: string | undefined;
    readonly className?: string;
    readonly depositMode: DepositMode;
    readonly dish: ShownDish;
    readonly heading?: 'h2' | 'h3';
    readonly isEarly?: boolean;
    readonly isFirst?: boolean;
    readonly listName: ListName;
    readonly photoPlace?: PhotoPlace;
    readonly place?: LabelPlace;
}

interface CardLook {
    readonly body: string;
    readonly button: string;
    readonly card: string;
    readonly category: string;
    readonly heart: string;
    readonly media: string;
    readonly name: string;
    readonly order: string;
    readonly preorder: string;
    readonly price: string;
    readonly soldOut: string;
    readonly text: string;
}

const LOOKS: Readonly<Record<LabelPlace, CardLook>> = {
    [LabelPlace.OrderPage]: {
        body: 'px-1 pt-space-9-10 pb-2 min-[1001px]:px-2 min-[1001px]:pt-3.5 min-[1001px]:pb-0',
        button: 'min-[1001px]:px-4 min-[1001px]:max-[1181px]:px-2.5 max-[1001px]:size-touch max-[1001px]:gap-0 max-[1001px]:p-0 max-[1001px]:focus-visible:rounded-full min-[1001px]:[&>svg]:hidden',
        card: 'flex flex-col p-2',
        category: 'max-[1001px]:hidden',
        heart: 'max-[1001px]:[--wishlist-gap:7px] max-[1001px]:[--wishlist-size:36px] max-[1001px]:@min-[200px]:[--wishlist-gap:10px] max-[1001px]:@min-[200px]:[--wishlist-size:44px]',
        media: '',
        name: '[--fit-size:var(--text-16-18)] max-[350px]:text-[max(13px,min(14px,100cqi/var(--word-width)))] max-[350px]:tracking-[-0.05em] min-[1001px]:[--fit-size:21px]',
        order: 'mt-auto min-h-touch justify-between gap-2 ps-1 max-[1001px]:has-data-[count=filled]:ps-0 max-[1001px]:has-data-[slot=sold-out]:flex-col max-[1001px]:has-data-[slot=sold-out]:items-start max-[1001px]:has-data-[slot=sold-out]:justify-center max-[1001px]:has-data-[slot=sold-out]:gap-1 min-[1001px]:min-h-[68px] min-[1001px]:flex-wrap min-[1001px]:gap-y-1.5 min-[1001px]:px-2 min-[1001px]:pt-3.5 min-[1001px]:pb-2',
        preorder:
            'max-[1001px]:mt-1.5 max-[1001px]:rounded-corner-10-12 max-[1001px]:px-2 max-[1001px]:py-1.5',
        price: 'max-[1001px]:tracking-[-0.01em] max-[1001px]:in-[:has(>[data-count=filled])]:hidden max-[1001px]:[&_[data-slot=price-deposit]]:mt-[3px] max-[1001px]:[&_[data-slot=price-deposit]]:text-[14px]',
        soldOut: 'max-[1001px]:text-14-15 max-[1001px]:leading-[1.1]',
        text: 'max-[1001px]:leading-[1.28] desktop:max-[1001px]:text-[15px]',
    },
    [LabelPlace.Row]: {
        body: 'desktop:px-2 desktop:pt-3.5',
        button: 'px-[11px] desktop:px-4',
        card: 'grid grid-cols-[minmax(0,1fr)_var(--tile-photo)] content-between gap-x-space-9-10 gap-y-0 py-3 pe-3 ps-4 [--tile-photo:calc(clamp(96px,28vw,132px)*var(--drawing-scale))] large-text:grid-cols-[minmax(0,1fr)] desktop:flex desktop:gap-0',
        category: '',
        heart: 'max-desktop:[--wishlist-gap:6px] max-desktop:[--wishlist-size:36px]',
        media: 'max-desktop:col-start-2 max-desktop:row-span-2 max-desktop:row-start-1 max-desktop:self-start large-text:col-auto large-text:row-auto large-text:mb-2 large-text:w-(--tile-photo) large-text:max-w-full',
        name: '[--fit-size:20px] max-[350px]:[--fit-size:18px] desktop:[--fit-size:21px]',
        order: 'min-h-[50px] flex-wrap gap-x-2 gap-y-1.5 pt-space-11-12 desktop:mt-auto desktop:min-h-[68px] desktop:justify-between desktop:px-2 desktop:pt-3.5 desktop:pb-2',
        preorder: '',
        price: '',
        soldOut: '',
        text: '',
    },
};

function OrderWords({ name }: { readonly name: string }) {
    const t = useTranslations('common.order');

    return (
        <>
            {t('action')}
            <span className="sr-only"> {name}</span>
        </>
    );
}

export function DishCard({
    beat,
    category,
    className,
    depositMode,
    dish: shown,
    heading: Heading = 'h3',
    isEarly = false,
    isFirst = false,
    listName,
    photoPlace,
    place = LabelPlace.Row,
}: DishCardProps) {
    const t = useTranslations('common.order');
    const dish = useDishNow(shown);
    const media = useRef<HTMLDivElement>(null);
    const { conflictsOf, mayOrder } = useVisitor();
    const { amountOf } = useOrderActions();

    const look = LOOKS[place];
    const isOnOrderPage = place === LabelPlace.OrderPage;
    const isOrderable = mayOrder && canBeOrdered(dish);
    const isDirect = isOnOrderPage && !dish.hasChoices;
    const inCart = isOnOrderPage && !isDirect ? amountOf(dish.id) : 0;
    const sizes =
        PHOTO_SIZES[
            photoPlace ?? (isOnOrderPage ? 'dishOnOrderPage' : 'dishInRow')
        ];
    const letters: MotionStyle = {
        '--longest-word': String(measureTitle(dish.name).longestWord),
    };

    useEffect(() => {
        const element = media.current;
        return element
            ? watchCard(element, { item: dishItem(dish), listName })
            : undefined;
    }, [dish, listName]);

    function measureOpening(): void {
        if (media.current) {
            measureOpenedCard(media.current);
        }
    }

    return (
        <Enter
            beat={beat}
            className={cn(
                'relative h-full min-w-0 gap-0 rounded-[24px] bg-primary-100 [--tile-corner:24px] in-data-[tone=light]:bg-white in-data-[tone=sand]:bg-white desktop:[--tile-corner:30px] desktop:data-[size=default]:rounded-[30px] desktop:data-[size=default]:p-2',
                look.card,
                className,
            )}
            effect={EntranceEffect.Card}
            render={<Card />}
        >
            <div className={cn('@container relative', look.media)} ref={media}>
                <DishPhoto
                    className={cn(
                        '[--photo-corner:17px] desktop:[--photo-corner:23px]',
                        !canBeOrdered(dish) && 'opacity-45',
                    )}
                    isEarly={isEarly}
                    isFirst={isFirst}
                    photo={dish.photo}
                    sizes={sizes}
                />
                <PhotoLabels
                    hasConflict={conflictsOf(dish).length > 0}
                    labels={dish.labels}
                    place={place}
                />
                <DishDiscount className="absolute start-2 top-2" dish={dish} />
                <SaveDish className={look.heart} dish={dish} />
            </div>
            <div className={cn('@container', look.body)}>
                {category && (
                    <p
                        className={cn(
                            'mb-1 text-15-16 leading-[1.3] font-semibold text-primary-900',
                            look.category,
                        )}
                    >
                        {category}
                    </p>
                )}
                <Heading
                    className={cn(
                        'line-clamp-2 pb-[0.07em] fit-words leading-[1.08] font-extrabold tracking-[-0.02em] text-balance wrap-break-word rtl:-mt-[0.16em] rtl:-mb-[0.09em] rtl:pt-[0.16em] rtl:pb-[0.16em] large-text:block large-text:text-[min(20px,8.6vw)]',
                        look.name,
                    )}
                    style={letters}
                >
                    <Link
                        className="outline-none after:absolute after:inset-0 after:rounded-(--tile-corner) focus-visible:after:outline-3 focus-visible:after:outline-offset-3 focus-visible:after:outline-(--focus-ring)"
                        href={routes.dish(dish)}
                        onClick={measureOpening}
                    >
                        <span className="link-line link-line-strong">
                            {dish.name}
                        </span>
                    </Link>
                </Heading>
                {dish.text !== '' && (
                    <ShortText
                        className={cn(
                            'mt-1 line-clamp-2 text-[16px] leading-[1.3] text-primary-900 rtl:-mb-[0.16em] rtl:pb-[0.16em]',
                            look.text,
                        )}
                    >
                        {dish.text}
                    </ShortText>
                )}
                <PreorderBadge
                    className={cn(
                        'mt-2 max-desktop:px-[9px] max-desktop:text-[14px] max-desktop:[&>svg]:hidden',
                        look.preorder,
                    )}
                    dish={dish}
                />
            </div>
            <div className={cn('flex items-center', look.order)}>
                <DishPrice
                    className={look.price}
                    depositMode={depositMode}
                    dish={dish}
                    look={PriceLook.Card}
                />
                {isOrderable && isDirect && (
                    <DishCount className="min-[1001px]:hidden" dish={dish} />
                )}
                {isOrderable && (
                    <OrderButton
                        className={cn(
                            'relative z-1 h-size-44-46 text-15-16',
                            look.button,
                            isDirect && 'max-[1001px]:hidden',
                        )}
                        dish={dish}
                        onClick={measureOpening}
                    >
                        {isOnOrderPage ? (
                            <>
                                <Plus className="size-size-20-22" />
                                <span className="max-[1001px]:sr-only">
                                    <OrderWords name={dish.name} />
                                </span>
                            </>
                        ) : (
                            <OrderWords name={dish.name} />
                        )}
                        {inCart > 0 && (
                            <>
                                <span
                                    aria-hidden
                                    className="absolute -end-1.25 -top-1.5 h-[max(var(--spacing-size-20-22),1.35em)] min-w-size-20-22 rounded-pill bg-primary-950 px-1.5 text-center text-[14px] leading-[max(var(--spacing-size-20-22),1.35em)] text-white tabular-nums min-[1001px]:hidden"
                                >
                                    {inCart}
                                </span>
                                <span className="sr-only">
                                    , {t('inCart', { count: inCart })}
                                </span>
                            </>
                        )}
                    </OrderButton>
                )}
                <SoldOutBadge className={look.soldOut} dish={dish} />
            </div>
        </Enter>
    );
}
