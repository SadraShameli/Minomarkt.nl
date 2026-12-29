import type { Dish } from '@minomarkt/shared/shapes/catalogue';
import { DishAvailability } from '@minomarkt/shared/values/catalogue';
import type { DepositMode } from '@minomarkt/shared/values/order';
import { useLocale, useTranslations } from 'next-intl';

import { beatsOf, EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import type { TrailLink } from '~/components/page/trail';
import { ingredientsOf, isHalal } from '~/features/dish/ingredients';
import { DishAllergens, DishLabels, DishNotices } from '~/features/menu';
import { RatingStars, scoreText } from '~/features/reviews';

import { DishBar, DishOrder, DishPieces, PagePrice } from './direct-order';
import { DishPhotos } from './dish-photos';
import { HALAL_LINE, HalalLine } from './halal-line';
import { pageDishOf } from './page-dish';
import { PageStockAlert } from './page-stock-alert';
import { PhotoOpening } from './photo-opening';

interface DishOpeningProps {
    readonly depositMode: DepositMode;
    readonly dish: Dish;
    readonly hasReviews: boolean;
    readonly hasStockAlert: boolean;
    readonly trail: readonly TrailLink[];
}

const LONG_NAME = 44;
const LONG_TEXT = 260;

const PANEL =
    'desktop:max-[1001px]:[--photo-size:min(100svh-198px,41vw)]! smallest:has-[[data-slot=notices]>:nth-child(2)]:max-h-none';

const NOTICES =
    'mt-3 grid gap-[9px] empty:hidden short:mt-[9px] short:gap-2 desktop:mt-[clamp(14px,2.2svh,24px)] desktop:gap-3.5';

const TEXT =
    'mt-[9px] max-w-[30em] text-pretty wrap-break-word whitespace-pre-line max-desktop:text-[16px] max-desktop:leading-[1.35] short:leading-[1.3] smallest:text-[15px] desktop:mt-[clamp(12px,2svh,20px)] desktop:text-[20px] desktop:leading-[1.4] low:text-[18px]';

const TEXT_BELOW_NOTICES =
    '[[data-slot=notices]:not(:empty)+&]:mt-3 short:[[data-slot=notices]:not(:empty)+&]:mt-[9px] desktop:[[data-slot=notices]:not(:empty)+&]:mt-[clamp(14px,2.2svh,24px)]';

const FACTS =
    'mt-[11px] flex flex-wrap items-center gap-x-[11px] gap-y-1.5 empty:hidden max-desktop:mt-[calc(11px+var(--words-air))] max-desktop:text-[15px] short:mt-2 short:text-[14px] desktop:mt-[clamp(14px,2.2svh,24px)] desktop:gap-x-4 desktop:gap-y-2';

const LABELS =
    '*:h-7 *:bg-white *:text-[14px] desktop:*:h-9 desktop:*:text-[16px]';

const ORDER =
    'flex flex-wrap items-center gap-x-space-23-28 gap-y-2 desktop:mt-[clamp(16px,2.6svh,26px)] desktop:max-[1001px]:gap-x-2.5! narrow:gap-x-3.5';

const DIRECT_ORDER =
    'gap-space-11-12 [--order-room:var(--spacing-space-25-30)] [--stepper-color:var(--color-white)] [--stepper-hover:var(--color-primary-100)] max-desktop:hidden narrow:gap-2 narrow:[--order-room:22px] narrow:[--stepper-size:52px] min-[1280px]:[&_[type=submit]]:min-w-[220px]';

export function isLongOpening({
    description,
    name,
    text,
}: Pick<Dish, 'description' | 'name' | 'text'>): boolean {
    return (
        Array.from(name).length > LONG_NAME ||
        Array.from(description || text).length > LONG_TEXT
    );
}

function Score({ average, count }: NonNullable<Dish['rating']>) {
    const t = useTranslations('dish.reviews');
    const score = scoreText(average, useLocale());

    return (
        <>
            <RatingStars label={t('average', { score })} stars={average} />
            <span aria-hidden className="link-line">
                {score} ({count})
            </span>
            <span className="sr-only">{t('count', { count })}</span>
        </>
    );
}

export function DishOpening({
    depositMode,
    dish,
    hasReviews,
    hasStockAlert,
    trail,
}: DishOpeningProps) {
    const t = useTranslations('common.dish');
    const { Rise, Title } = EntranceEffect;
    const [
        ,
        titleBeat,
        ratingBeat,
        noticesBeat,
        textBeat,
        factsBeat,
        orderBeat,
    ] = beatsOf([Rise, Title, Rise, Rise, Rise, Rise, Rise]);
    const shown = pageDishOf(dish);
    const text = dish.description || dish.text;
    const ingredients = ingredientsOf(dish, useLocale());
    const asksStockAlert =
        hasStockAlert && dish.availability === DishAvailability.SoldOut;
    const isLong = isLongOpening(dish) || asksStockAlert;

    return (
        <DishPieces>
            <PhotoOpening
                bottom={<DishBar dish={shown} />}
                className={isLong ? `${PANEL} max-desktop:max-h-none` : PANEL}
                photo={<DishPhotos dish={shown} isLong={isLong} />}
                title={dish.name}
                titleBeat={titleBeat ?? 0}
                trail={trail}
            >
                {dish.rating !== null && hasReviews && (
                    <Enter
                        beat={ratingBeat}
                        className="mt-1.5 inline-flex min-h-8 items-center gap-2 font-bold desktop:mt-2.5 desktop:min-h-touch"
                        effect={Rise}
                        render={<a href="#reviews" />}
                    >
                        <Score {...dish.rating} />
                    </Enter>
                )}
                <Enter
                    beat={noticesBeat}
                    className={NOTICES}
                    data-slot="notices"
                    effect={Rise}
                >
                    <DishNotices dish={shown} />
                </Enter>
                {text !== '' && (
                    <Enter
                        beat={textBeat}
                        className={`${TEXT} ${TEXT_BELOW_NOTICES}`}
                        effect={Rise}
                        render={<p />}
                    >
                        {text}
                    </Enter>
                )}
                <Enter beat={factsBeat} className={FACTS} effect={Rise}>
                    <DishLabels className={LABELS} labels={dish.labels} />
                    {ingredients !== null && (
                        <p>
                            <strong className="font-bold">
                                {t('ingredients')}
                            </strong>{' '}
                            {ingredients}
                        </p>
                    )}
                    <DishAllergens dish={shown} />
                </Enter>
                {isHalal(dish) && (
                    <Enter
                        beat={factsBeat}
                        className={`${HALAL_LINE} mt-3 desktop:mt-[clamp(14px,2.2svh,24px)]`}
                        effect={Rise}
                        render={<p />}
                    >
                        <HalalLine />
                    </Enter>
                )}
                <Enter beat={orderBeat} className={ORDER} effect={Rise}>
                    <PagePrice depositMode={depositMode} dish={shown} />
                    <DishOrder
                        buttonClassName="min-w-size-190-220 max-desktop:hidden narrow:min-w-0"
                        className={DIRECT_ORDER}
                        dish={shown}
                    />
                </Enter>
                {hasStockAlert && (
                    <PageStockAlert
                        dish={{
                            availability: dish.availability,
                            id: dish.id,
                        }}
                    />
                )}
            </PhotoOpening>
        </DishPieces>
    );
}
