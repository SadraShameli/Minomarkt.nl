'use client';

import { lowestPrice } from '@minomarkt/money';
import { amountText } from '@minomarkt/shared/amounts';
import type { DishCard, Package } from '@minomarkt/shared/shapes/catalogue';
import { useLocale, useTranslations } from 'next-intl';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import {
    DishAllergens,
    DishLabels,
    DishNotices,
    DishPhoto,
    PHOTO_SIZES,
    useDishNow,
    usePackageNow,
} from '~/features/menu';
import { Link } from '~/lib/i18n/navigation';
import { routes } from '~/lib/routes';
import { cn } from '~/lib/utils';

interface DishInContentsProps {
    readonly dish: DishCard;
    readonly offered: Pick<Package, 'id' | 'unavailableDishIds'>;
    readonly pieces: number;
}

export function DishInContents({
    dish: shown,
    offered,
    pieces,
}: DishInContentsProps) {
    const t = useTranslations('common');
    const locale = useLocale();
    const dish = useDishNow(shown);
    const isAvailable = !usePackageNow(offered).unavailableDishIds.includes(
        dish.id,
    );
    const address = routes.dish(dish);
    const cents = lowestPrice(dish);

    return (
        <Enter
            className="grid grid-cols-[82px_minmax(0,1fr)] items-center gap-x-3.5 gap-y-1 py-4 not-first:border-t-2 not-first:border-primary-100 desktop:grid-cols-[142px_minmax(0,1fr)_auto] desktop:gap-x-7 desktop:py-5"
            effect={EntranceEffect.Row}
            render={<li />}
        >
            <Link
                aria-hidden
                className="block size-[82px] max-desktop:row-span-2 max-desktop:self-start desktop:size-[142px]"
                href={address}
                tabIndex={-1}
            >
                <DishPhoto
                    className={cn(
                        'size-full [--photo-corner:19px] desktop:[--photo-corner:28px]',
                        !isAvailable && 'opacity-45',
                    )}
                    photo={dish.photo}
                    sizes={PHOTO_SIZES.packagePageDish}
                />
            </Link>
            <div className="min-w-0">
                <h3 className="text-[21px] leading-[1.04] font-extrabold tracking-[-0.02em] text-balance desktop:text-[30px]">
                    <Link className="tap-target" href={address}>
                        <span className="text-primary-700">{pieces}×</span>{' '}
                        <span className="link-line link-line-strong">
                            {dish.name}
                        </span>
                    </Link>
                </h3>
                {dish.text !== '' && (
                    <p className="mt-2 text-[16px] leading-[1.35] desktop:text-[18px]">
                        {dish.text}
                    </p>
                )}
                <DishLabels className="mt-space-9-10" labels={dish.labels} />
                <div className="mt-space-9-10 grid gap-2 text-[16px] leading-[1.35]">
                    <DishAllergens dish={dish} />
                    <DishNotices dish={dish} saysSoldOut={false} />
                </div>
            </div>
            <p className="flex flex-wrap items-baseline gap-x-[5px] text-[16px] leading-tight font-semibold max-desktop:col-start-2 desktop:flex-col desktop:items-end">
                {cents !== null && (
                    <span className="text-[18px] font-extrabold desktop:text-[26px]">
                        {amountText(cents, { locale })}
                    </span>
                )}
                {cents !== null && pieces > 1 && (
                    <span>{t('price.unit.piece')}</span>
                )}
                {!isAvailable && (
                    <span className="font-bold text-primary-700 desktop:mt-1">
                        {t('dish.soldOut')}
                    </span>
                )}
            </p>
        </Enter>
    );
}
