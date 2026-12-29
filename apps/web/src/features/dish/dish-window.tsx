'use client';

import { DishAvailability, DishUnit } from '@minomarkt/shared/values/catalogue';
import { DepositMode } from '@minomarkt/shared/values/order';
import { useLocale, useTranslations } from 'next-intl';

import { ArrowLink } from '~/components/page/arrow-link';
import {
    DishAllergens,
    DishDiscount,
    DishLabels,
    DishNotices,
    DishPhoto,
    DishPrice,
    MeasureViewedDish,
    PHOTO_SIZES,
    PriceLook,
    SaveDish,
    useWindowDishesNow,
} from '~/features/menu';
import { usePathname } from '~/lib/i18n/navigation';
import { routes } from '~/lib/routes';

import { DishForm, type DishFormProps } from './dish-form';
import { ingredientsOf } from './ingredients';
import { StockAlert } from './on-demand';
import { OrderWindowHead, OrderWindowTitle } from './window-layout';
import type { DishForWindow } from './window-shapes';

interface DishWindowProps
    extends DishForWindow, Omit<DishFormProps, 'children' | 'dish' | 'side'> {}

export function DishWindow({
    depositMode,
    dish: shown,
    hasStockAlert,
    ...form
}: DishWindowProps) {
    const [dish = shown] = useWindowDishesNow([shown]);
    const t = useTranslations('common');
    const locale = useLocale();
    const page = usePathname();
    const address = routes.dish(dish);
    const text = dish.description || dish.text;
    const ingredients = ingredientsOf(dish, locale);
    const hasPriceDetails =
        (dish.offer !== null && dish.offer.wasCents !== null) ||
        dish.unit === DishUnit.Kilo ||
        (depositMode !== DepositMode.Off && dish.depositCents > 0);

    return (
        <DishForm
            {...form}
            dish={dish}
            side={
                <div className="relative aspect-square max-h-full min-h-0 w-full min-w-0 [--wishlist-gap:14px]">
                    <DishPhoto
                        className="size-full rounded-corner-31-36"
                        photo={dish.photo}
                        sizes={PHOTO_SIZES.dishWindow}
                    />
                    <DishDiscount
                        className="absolute start-4 top-4"
                        dish={dish}
                    />
                    <SaveDish dish={dish} />
                </div>
            }
        >
            <MeasureViewedDish dish={dish} />
            <OrderWindowHead
                smallPhoto={
                    <>
                        <DishPhoto
                            className="size-full"
                            photo={dish.photo}
                            sizes={PHOTO_SIZES.dishWindowSmall}
                        />
                        <SaveDish dish={dish} />
                    </>
                }
            >
                <OrderWindowTitle>{dish.name}</OrderWindowTitle>
            </OrderWindowHead>
            <div className="grid justify-items-start gap-space-12-14">
                <DishNotices dish={dish} />
                <DishLabels labels={dish.labels} />
                {text !== '' && (
                    <p className="wrap-break-word whitespace-pre-line">
                        {text}
                    </p>
                )}
                {ingredients !== null && (
                    <p>
                        <strong className="font-bold">
                            {t('dish.ingredients')}
                        </strong>{' '}
                        {ingredients}
                    </p>
                )}
                <DishAllergens dish={dish} />
                {hasPriceDetails && (
                    <p>
                        <DishPrice
                            depositMode={depositMode}
                            dish={dish}
                            look={PriceLook.Window}
                            showsUnit={dish.unit === DishUnit.Kilo}
                        />
                    </p>
                )}
                {hasStockAlert &&
                    dish.availability === DishAvailability.SoldOut && (
                        <StockAlert dish={dish} isEnabled />
                    )}
                {page !== address && (
                    <ArrowLink
                        link={{
                            title: t('window.details'),
                            url: address,
                        }}
                    />
                )}
            </div>
        </DishForm>
    );
}
