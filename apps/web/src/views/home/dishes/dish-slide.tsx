import { ListName } from '@minomarkt/shared/values/measuring';
import type { DepositMode } from '@minomarkt/shared/values/order';
import { useLocale, useTranslations } from 'next-intl';
import { Fragment, useEffect, useRef } from 'react';

import type { MotionStyle } from '~/components/motion/timing';
import { Photo } from '~/components/photo/photo';
import { dishItem, measureOpenedCard, watchCard } from '~/features/measuring';
import {
    canBeOrdered,
    DishDiscount,
    DishPrice,
    OrderButton,
    PreorderBadge,
    preorderTitle,
    useDishNow,
    useVisitor,
} from '~/features/menu';
import { Link } from '~/lib/i18n/navigation';
import { routes } from '~/lib/routes';
import { unbroken } from '~/lib/unbroken';
import type { HomeDish } from '~/views/home/dish-groups';

import { nameInLines } from './dish-steps';

const PHOTO_SIZES =
    '(max-width: 37.5em) calc(100vw - 84px), (max-width: 56.25em) max(186px, min(100vw - 138px, 100vh - 440px, 680px)), min(32vw, 480px)';

const PHOTO_SIZES_BELOW =
    '(max-width: 37.5em) calc(50vw - 42px), (max-width: 56.25em) max(93px, min(50vw - 69px, 50vh - 220px, 340px)), min(16vw, 240px)';

const SLIDE =
    'col-start-1 row-start-1 grid grid-cols-[minmax(0,1fr)] content-start';

const TITLE =
    'grid w-(--copy-width) text-[length:min(var(--title-size),var(--title-block)/var(--title-lines),var(--copy-width)/(var(--title-letters)*var(--letter-width)))] leading-[0.94] font-extrabold tracking-[-0.035em] [@media(min-width:601px)_and_(max-width:900px)_and_(max-aspect-ratio:799/1000)]:text-[length:min(var(--title-size),var(--copy-width)/(var(--name-letters)*var(--letter-width)))] [@media(min-width:540px)_and_(max-height:500px)]:text-[length:min(var(--title-size),var(--copy-width)/(var(--name-letters)*var(--letter-width)))]';

const LINE =
    '-mx-[0.1em] -mt-[0.06em] -mb-[0.16em] block overflow-clip px-[0.1em] pt-[0.06em] pb-[0.16em] whitespace-nowrap rtl:-mt-[0.26em] rtl:-mb-[0.32em] rtl:pt-[0.26em] rtl:pb-[0.32em] [@media(min-width:601px)_and_(max-width:900px)_and_(max-aspect-ratio:799/1000)]:m-0 [@media(min-width:601px)_and_(max-width:900px)_and_(max-aspect-ratio:799/1000)]:inline [@media(min-width:601px)_and_(max-width:900px)_and_(max-aspect-ratio:799/1000)]:p-0 [@media(min-width:540px)_and_(max-height:500px)]:m-0 [@media(min-width:540px)_and_(max-height:500px)]:inline [@media(min-width:540px)_and_(max-height:500px)]:p-0';

const PRICE =
    'relative text-[length:var(--price-size)] leading-(--price-line) font-extrabold tracking-[-0.03em] whitespace-nowrap [&_[data-slot=price-deposit]]:mt-[calc(-1*var(--spacing-space-11-13))] [&_[data-slot=price-deposit]]:text-[14px] [&_[data-slot=price-deposit]]:leading-5 [&_[data-slot=price-deposit]]:tracking-normal has-[del]:flex has-[del]:items-baseline has-[del]:gap-x-2 [&>[data-price-before]]:contents [&_del]:order-last [&_del]:text-[17px] [&_del]:tracking-normal [&_del]:text-primary-900';

const BUTTON =
    'pointer-events-auto max-[349px]:px-4 [@media(min-width:540px)_and_(max-height:500px)]:mt-px [@media(min-width:540px)_and_(max-height:500px)]:h-11 [@media(min-width:901px)_and_(max-width:1000px)_and_(min-height:501px)]:px-5';

const PHOTO =
    'pointer-events-none absolute top-(--photo-top) start-(--photo-left) z-1 h-(--photo-height) w-(--photo-width) overflow-clip rounded-(--photo-corner) bg-primary-300 [@media(max-width:900px),(max-height:500px)]:drop-shadow-[0_10px_9px] [@media(max-width:900px),(max-height:500px)]:drop-shadow-primary-950/26 [@media(min-width:901px)_and_(min-height:501px)]:shadow-[0_22px_40px] [@media(min-width:901px)_and_(min-height:501px)]:shadow-primary-950/34';

export function DishSlide({
    depositMode,
    dish: shown,
    isCurrent,
    isEarly,
    isFirst,
    isSmall,
    place,
}: {
    readonly depositMode: DepositMode;
    readonly dish: HomeDish;
    readonly isCurrent: boolean;
    readonly isEarly: boolean;
    readonly isFirst: boolean;
    readonly isSmall: boolean;
    readonly place: number;
}) {
    const dish = useDishNow(shown);
    const t = useTranslations('common');
    const locale = useLocale();
    const photo = useRef<HTMLDivElement>(null);
    const { mayOrder } = useVisitor();

    useEffect(() => {
        const element = photo.current;
        return element && isCurrent
            ? watchCard(element, {
                  item: dishItem(dish),
                  listName: ListName.ProductSelection,
                  place,
              })
            : undefined;
    }, [dish, isCurrent, place]);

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
        >
            <div className="relative z-3" data-dish-words="">
                <h2 className={TITLE} style={letters}>
                    <Link
                        className="pointer-events-auto tap-target block justify-self-start"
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
                <div className="home-dishes-about mt-(--about-gap) w-(--copy-width) text-primary-900">
                    {dish.text !== '' && (
                        <p className="max-w-[68ch] text-wrap [@media(min-width:901px)_and_(min-height:501px)]:max-w-[42ch] [@media(min-width:901px)_and_(min-height:501px)]:text-pretty">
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
                className="relative z-3 mt-(--order-top) flex items-start gap-(--order-gap) self-start large-text:max-w-(--copy-width) large-text:flex-wrap"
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
            <div className={PHOTO} data-dish-photo="" ref={photo}>
                <DishDiscount
                    className="absolute start-4 top-4 z-1 text-[17px] desktop:start-5 desktop:top-5 desktop:rounded-[12px] desktop:px-3 desktop:py-2 desktop:text-[21px]"
                    dish={dish}
                />
                <Photo
                    boxShape={1}
                    isEarly={isEarly}
                    isFirst={isFirst}
                    photo={{ ...dish.photo, alternativeText: dish.name }}
                    sizes={isSmall ? PHOTO_SIZES_BELOW : PHOTO_SIZES}
                />
            </div>
        </article>
    );
}
