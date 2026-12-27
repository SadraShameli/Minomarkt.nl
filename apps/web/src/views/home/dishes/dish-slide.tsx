import { ListName } from '@minomarkt/shared/shapes/measuring';
import type { DepositMode } from '@minomarkt/shared/values/order';
import { useLocale, useTranslations } from 'next-intl';
import { Fragment, useEffect, useRef } from 'react';

import type { MotionStyle } from '~/components/motion/timing';
import { Photo } from '~/components/photo/photo';
import { dishItem, measureOpenedCard, watchCard } from '~/features/measuring';
import {
    canBeOrdered,
    DishPrice,
    OrderButton,
    PreorderBadge,
    preorderTitle,
    useVisitor,
} from '~/features/menu';
import { Link } from '~/lib/i18n/navigation';
import { routes } from '~/lib/routes';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';
import type { HomeDish } from '~/views/home/dish-groups';

import { nameInLines } from './dish-steps';
import { type SlideState, useSlideMoves } from './use-slide-moves';

const PHOTO_SIZES =
    '(max-width: 37.5em) max(186px, min(100vw - 98px, 100vh - 440px)), (max-width: 56.25em) max(186px, min(100vw - 138px, 100vh - 440px, 680px)), min(38vw, 580px)';

const SLIDE =
    'col-start-1 row-start-1 grid grid-cols-[minmax(0,1fr)] content-center [@media(max-width:900px),(max-height:500px)]:content-start [@media(min-width:540px)_and_(max-width:900px)_and_(min-aspect-ratio:4/5),(min-width:540px)_and_(max-height:500px)]:content-center noscript:relative noscript:flex-[0_0_100%] noscript:snap-start noscript:pt-(--copy-top) noscript:ps-(--copy-left)';

const SEEN = 'not-in-data-[state=active]:opacity-0 noscript:opacity-100!';

const APPEARS =
    'in-data-[state=active]:in-[[data-dishes=untouched]]:motion-safe:animate-[enter-appear_600ms_ease-out_backwards]';

const TITLE =
    'grid w-(--copy-width) text-[length:min(var(--title-size),var(--title-block)/var(--title-lines),var(--copy-width)/(var(--title-letters)*var(--letter-width)))] leading-[0.94] font-extrabold tracking-[-0.035em] [@media(min-width:601px)_and_(max-width:900px)_and_(max-aspect-ratio:799/1000)]:text-[length:min(var(--title-size),var(--copy-width)/(var(--name-letters)*var(--letter-width)))] [@media(min-width:540px)_and_(max-height:500px)]:text-[length:min(var(--title-size),var(--copy-width)/(var(--name-letters)*var(--letter-width)))]';

const LINE =
    '-mx-[0.1em] -mt-[0.06em] -mb-[0.16em] block overflow-clip px-[0.1em] pt-[0.06em] pb-[0.16em] whitespace-nowrap rtl:-mt-[0.26em] rtl:-mb-[0.32em] rtl:pt-[0.26em] rtl:pb-[0.32em] [@media(min-width:601px)_and_(max-width:900px)_and_(max-aspect-ratio:799/1000)]:m-0 [@media(min-width:601px)_and_(max-width:900px)_and_(max-aspect-ratio:799/1000)]:inline [@media(min-width:601px)_and_(max-width:900px)_and_(max-aspect-ratio:799/1000)]:p-0 [@media(min-width:540px)_and_(max-height:500px)]:m-0 [@media(min-width:540px)_and_(max-height:500px)]:inline [@media(min-width:540px)_and_(max-height:500px)]:p-0';

const PRICE =
    'relative text-[length:var(--price-size)] leading-(--price-line) font-extrabold tracking-[-0.03em] whitespace-nowrap [&_[data-slot=price-deposit]]:mt-[calc(-1*var(--spacing-space-11-13))] [&_[data-slot=price-deposit]]:text-[14px] [&_[data-slot=price-deposit]]:leading-5 [&_[data-slot=price-deposit]]:tracking-normal [&_del]:absolute [&_del]:bottom-[-7px] [&_del]:start-0.5 [&_del]:text-15-16 [&_del]:leading-5 [&_del]:tracking-normal [&_del]:text-primary-900 [@media(min-width:901px)_and_(min-height:501px)]:[&_del]:bottom-[-14px]';

const BUTTON =
    'pointer-events-none in-data-[state=active]:pointer-events-auto max-[349px]:px-4 [@media(min-width:540px)_and_(max-height:500px)]:mt-px [@media(min-width:540px)_and_(max-height:500px)]:h-11 [@media(min-width:901px)_and_(max-width:1000px)_and_(min-height:501px)]:px-5';

const PHOTO =
    'pointer-events-none absolute top-(--photo-top) start-(--edge) z-1 h-(--photo-height) w-(--photo-width) overflow-clip rounded-(--photo-corner) bg-primary-300 not-in-data-[state=active]:not-in-data-[state=leaving]:hidden noscript:block! [@media(max-width:900px),(max-height:500px)]:drop-shadow-[0_10px_9px] [@media(max-width:900px),(max-height:500px)]:drop-shadow-primary-950/26 [@media(min-width:901px)_and_(min-height:501px)]:top-[calc(var(--middle)-var(--photo-height)/2)] [@media(min-width:901px)_and_(min-height:501px)]:start-(--photo-left) [@media(min-width:901px)_and_(min-height:501px)]:shadow-[0_22px_40px] [@media(min-width:901px)_and_(min-height:501px)]:shadow-primary-950/34';

export interface DishSlideProps {
    readonly depositMode: DepositMode;
    readonly dish: HomeDish;
    readonly isFirst: boolean;
    readonly isInert: boolean;
    readonly onGone: () => void;
    readonly shift: string;
    readonly slideId: string;
    readonly state: SlideState;
}

export function DishSlide({
    depositMode,
    dish,
    isFirst,
    isInert,
    onGone,
    shift,
    slideId,
    state,
}: DishSlideProps) {
    const t = useTranslations('common');
    const locale = useLocale();
    const slide = useRef<HTMLElement>(null);
    const photo = useRef<HTMLDivElement>(null);
    const { mayOrder } = useVisitor();
    useSlideMoves(slide, state, shift, onGone);

    useEffect(() => {
        const element = photo.current;
        return element
            ? watchCard(element, {
                  item: dishItem(dish),
                  listName: ListName.ProductSelection,
              })
            : undefined;
    }, [dish]);

    const measureOpening = () => {
        if (photo.current) {
            measureOpenedCard(photo.current);
        }
    };
    const { lines, longest } = nameInLines(dish.name);
    const letters: MotionStyle = {
        '--name-letters': String(Array.from(dish.name).length),
        '--title-letters': String(longest),
        '--title-lines': String(lines.length),
    };

    return (
        <article
            className={SLIDE}
            data-dish-notice={
                preorderTitle(dish, t, locale) === null ? undefined : ''
            }
            data-slide={slideId}
            data-state={state}
            inert={isInert}
            ref={slide}
        >
            <div
                className={cn('relative z-3', SEEN, APPEARS)}
                data-dish-words=""
            >
                <h2 className={TITLE} style={letters}>
                    <Link
                        className="pointer-events-none tap-target block justify-self-start in-data-[state=active]:pointer-events-auto noscript:pointer-events-auto"
                        href={routes.dish(dish)}
                        onClick={measureOpening}
                    >
                        {lines.map((line, place) => (
                            <Fragment key={line}>
                                {place > 0 && ' '}
                                <span className={LINE}>
                                    <span className="link-line link-line-strong">
                                        {line}
                                    </span>
                                </span>
                            </Fragment>
                        ))}
                    </Link>
                </h2>
                <div className="mt-(--about-gap) w-(--copy-width) text-primary-900">
                    {dish.text !== '' && (
                        <p className="max-w-[68ch] text-[length:var(--words-size)] leading-(--words-line) text-wrap [@media(min-width:901px)_and_(min-height:501px)]:max-w-[33ch] [@media(min-width:901px)_and_(min-height:501px)]:text-pretty">
                            {unbroken(dish.text)}
                        </p>
                    )}
                    <PreorderBadge
                        className="mt-2 w-fit bg-white py-1.5"
                        dish={dish}
                    />
                </div>
            </div>
            <div
                className={cn(
                    'relative z-3 mt-(--order-top) flex items-start gap-(--order-gap) self-start large-text:max-w-(--copy-width) large-text:flex-wrap',
                    SEEN,
                    APPEARS,
                )}
                data-dish-words=""
            >
                <DishPrice
                    className={PRICE}
                    depositMode={depositMode}
                    dish={dish}
                />
                {mayOrder && canBeOrdered(dish) && (
                    <OrderButton
                        className={BUTTON}
                        dish={dish}
                        onClick={measureOpening}
                    >
                        {t('order.action')}
                        <span className="sr-only"> {dish.name}</span>
                    </OrderButton>
                )}
            </div>
            <div
                className={cn(PHOTO, SEEN, APPEARS)}
                data-dish-photo=""
                ref={photo}
            >
                <Photo
                    boxShape={1}
                    isFirst={isFirst}
                    photo={{ ...dish.photo, alternativeText: dish.name }}
                    sizes={PHOTO_SIZES}
                />
            </div>
        </article>
    );
}
