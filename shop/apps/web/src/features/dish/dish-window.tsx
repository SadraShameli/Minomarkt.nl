'use client';

import type { Dish } from '@minomarkt/shared/shapes/catalogue';
import { DishUnit, TermKind } from '@minomarkt/shared/values/catalogue';
import { usePathname } from 'next/navigation';

import { ArrowLink } from '~/components/page/arrow-link';
import {
    depositText,
    DishAllergens,
    DishLabels,
    DishNotices,
    DishPhoto,
    DishPrice,
    PHOTO_SIZES,
    PriceLook,
    SaveDish,
} from '~/features/menu';

import { DishForm, type DishFormProps } from './dish-form';
import { StockAlert } from './stock-alert';
import { OrderWindowHead, OrderWindowTitle } from './window-layout';
import type { DishForWindow } from './window-shapes';

type DishWindowProps = DishForWindow &
    Omit<DishFormProps, 'children' | 'dish' | 'side'>;

const LIST_END = /[\s.]+$/;

function asList(text: string): string {
    return text
        .toLocaleLowerCase('nl')
        .split(/,|\ben\b/)
        .map((part) => part.replace(LIST_END, '').trim())
        .join();
}

export function ingredientsOf({
    description,
    terms,
    text,
}: Pick<Dish, 'description' | 'terms' | 'text'>): string | null {
    const names = terms
        .filter(({ kind }) => kind === TermKind.Ingredient)
        .map(({ name }) => name)
        .join(', ');
    return names === '' || asList(names) === asList(description || text)
        ? null
        : names;
}

export function DishWindow({
    depositMode,
    dish,
    hasStockAlert,
    ...form
}: DishWindowProps) {
    const page = usePathname();
    const address = `/product/${dish.address}/`;
    const text = dish.description || dish.text;
    const ingredients = ingredientsOf(dish);
    const hasPriceDetails =
        (dish.offer !== null && dish.offer.wasCents !== null) ||
        dish.unit === DishUnit.Kilo ||
        depositText(dish.depositCents, depositMode) !== null;

    return (
        <DishForm
            {...form}
            dish={dish}
            side={
                <div className="relative aspect-square max-h-full min-h-0 w-full min-w-0 [--wishlist-gap:14px]">
                    <DishPhoto
                        className="size-full rounded-corner-36"
                        photo={dish.photo}
                        sizes={PHOTO_SIZES.dishWindow}
                    />
                    <SaveDish dish={dish} />
                </div>
            }
        >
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
            <div className="grid justify-items-start gap-space-14">
                <DishNotices dish={dish} />
                <DishLabels labels={dish.labels} />
                {text !== '' && (
                    <p className="wrap-break-word whitespace-pre-line">
                        {text}
                    </p>
                )}
                {ingredients !== null && (
                    <p>
                        <strong className="font-bold">Ingrediënten:</strong>{' '}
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
                <StockAlert dish={dish} isEnabled={hasStockAlert} />
                {page !== address && (
                    <ArrowLink
                        link={{
                            title: 'Bekijk volledige details',
                            url: address,
                        }}
                    />
                )}
            </div>
        </DishForm>
    );
}
