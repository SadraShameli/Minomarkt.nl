import { lowestPrice } from '@minomarkt/money';
import { amountText } from '@minomarkt/shared/amounts';
import type { Cents } from '@minomarkt/shared/shapes/basics';
import type { DishCard } from '@minomarkt/shared/shapes/catalogue';
import type { Locale } from '@minomarkt/shared/values/locale';
import { DepositMode } from '@minomarkt/shared/values/order';
import { cva } from 'class-variance-authority';
import { useLocale, useTranslations } from 'next-intl';

import type { Translator } from '~/lib/i18n/translator';
import { cn } from '~/lib/utils';

export const PriceLook = {
    Card: 'card',
    Page: 'page',
    Plain: 'plain',
    Window: 'window',
} as const;

export type PriceLook = (typeof PriceLook)[keyof typeof PriceLook];

export type PricedDish = Pick<
    DishCard,
    | 'depositCents'
    | 'offer'
    | 'priceCents'
    | 'priceFrom'
    | 'requiredCents'
    | 'unit'
>;

interface DishPriceProps {
    readonly className?: string;
    readonly depositMode: DepositMode;
    readonly dish: PricedDish;
    readonly look?: PriceLook;
    readonly pieces?: number;
    readonly showsUnit?: boolean;
}

const priceVariants = cva('tabular-nums', {
    variants: {
        look: {
            card: 'block text-[20px] leading-none font-extrabold tracking-[-0.02em] desktop:text-[25px]',
            page: 'flex flex-wrap items-baseline gap-x-space-11-12 text-40-48 leading-none font-extrabold tracking-[-0.02em] desktop:max-[1001px]:text-[34px]',
            plain: '',
            window: 'block text-22-24 font-extrabold',
        },
    },
});

const fromVariants = cva('text-14-15 font-semibold tracking-normal', {
    variants: {
        look: { card: 'mb-[3px] block', page: '', plain: '', window: '' },
    },
});

const wasVariants = cva('line-through', {
    variants: {
        look: {
            card: 'block text-14-15 font-semibold',
            page: 'text-22-24 font-semibold tracking-normal',
            plain: '',
            window: 'text-16-18 font-medium',
        },
    },
});

const noteVariants = cva('', {
    variants: {
        look: {
            card: 'mt-1 block text-14-12 leading-[1.2] font-medium tracking-normal text-primary-900',
            page: 'order-3 basis-full text-15-16 leading-[1.35] font-medium tracking-normal',
            plain: 'block text-14-12 font-medium text-primary-900',
            window: 'block text-15-16 font-medium',
        },
    },
});

export function priceNow({
    offer,
    priceCents,
}: Pick<PricedDish, 'offer' | 'priceCents'>): Cents | null {
    return offer?.priceCents ?? priceCents;
}

export function depositText(
    depositCents: Cents,
    mode: DepositMode,
    t: Translator<'common.price'>,
    locale: Locale,
): string | null {
    if (mode === DepositMode.Off || depositCents === 0) {
        return null;
    }
    return t(
        mode === DepositMode.Included ? 'depositIncluded' : 'depositSeparate',
        { amount: amountText(depositCents, { locale }) },
    );
}

export function DishPrice({
    className,
    depositMode,
    dish,
    look = PriceLook.Plain,
    pieces = 1,
    showsUnit = false,
}: DishPriceProps) {
    const t = useTranslations('common.price');
    const locale = useLocale();
    const nowCents = lowestPrice(dish);
    if (nowCents === null) {
        return null;
    }
    const wasCents = dish.offer?.wasCents ?? null;
    const shownWasCents =
        wasCents === null ? null : wasCents + dish.requiredCents;
    const deposit = depositText(dish.depositCents, depositMode, t, locale);

    return (
        <span className={cn(priceVariants({ look }), className)}>
            {dish.priceFrom && (
                <>
                    <span className={fromVariants({ look })}>
                        {t('from')}
                    </span>{' '}
                </>
            )}
            {shownWasCents !== null && (
                <>
                    <del className={wasVariants({ look })}>
                        <span className="sr-only">{t('was')} </span>
                        {amountText(shownWasCents * pieces, { locale })}
                    </del>{' '}
                </>
            )}
            <span>{amountText(nowCents * pieces, { locale })}</span>
            {showsUnit && (
                <span className={noteVariants({ look })}>
                    {' '}
                    {t(`unit.${dish.unit}`)}
                </span>
            )}
            {deposit !== null && (
                <small
                    className={noteVariants({ look })}
                    data-slot="price-deposit"
                >
                    {' '}
                    {deposit}
                </small>
            )}
        </span>
    );
}
