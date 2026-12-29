import { lowestPrice } from '@minomarkt/money';
import { amountText } from '@minomarkt/shared/amounts';
import type { Cents } from '@minomarkt/shared/shapes/basics';
import type { DishCard } from '@minomarkt/shared/shapes/catalogue';
import type { Locale } from '@minomarkt/shared/values/locale';
import { DepositMode } from '@minomarkt/shared/values/order';
import { cva } from 'class-variance-authority';
import { useLocale, useTranslations } from 'next-intl';

import { Badge } from '~/components/ui/badge';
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

const leadVariants = cva('font-semibold tracking-normal', {
    variants: {
        look: {
            card: 'mb-[3px] block text-14-15 whitespace-nowrap',
            page: 'flex items-baseline gap-x-2 text-14-15 [&>del]:text-22-24',
            plain: 'text-14-15',
            window: 'text-14-15 [&>del]:text-16-18',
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

interface Saving {
    readonly percent: number;
    readonly savingCents: Cents;
    readonly wasCents: Cents;
}

export function savingOf(dish: PricedDish): Saving | null {
    const nowCents = lowestPrice(dish);
    const beforeCents = dish.offer?.wasCents ?? null;
    if (nowCents === null || beforeCents === null) {
        return null;
    }
    const wasCents = beforeCents + dish.requiredCents;
    const savingCents = wasCents - nowCents;
    return {
        percent: Math.floor((savingCents * 100) / wasCents),
        savingCents,
        wasCents,
    };
}

export function OldPrice({
    cents,
    className,
}: {
    readonly cents: Cents | null | undefined;
    readonly className?: string;
}) {
    const t = useTranslations('common.price');
    const locale = useLocale();

    return (
        typeof cents === 'number' && (
            <del className={cn('font-semibold tabular-nums', className)}>
                <span className="sr-only">{t('was')} </span>
                {amountText(cents, { locale })}
            </del>
        )
    );
}

export function DishSaving({
    className,
    dish,
    pieces = 1,
}: Pick<DishPriceProps, 'className' | 'dish' | 'pieces'>) {
    const t = useTranslations('common.package');
    const locale = useLocale();
    const saving = savingOf(dish);

    return (
        saving && (
            <Badge
                className={cn('tabular-nums', className)}
                size="lg"
                variant="tint"
            >
                {t('saving', {
                    amount: amountText(saving.savingCents * pieces, {
                        locale,
                    }),
                })}
            </Badge>
        )
    );
}

export function DishDiscount({
    className,
    dish,
}: Pick<DishPriceProps, 'className' | 'dish'>) {
    const t = useTranslations('common.package');
    const locale = useLocale();
    const saving = savingOf(dish);

    return (
        saving && (
            <span
                className={cn(
                    'pointer-events-none rounded-[9px] bg-primary-700 px-2 py-1.5 text-[15px] leading-none font-extrabold text-white tabular-nums desktop:text-[17px]',
                    className,
                )}
            >
                <bdi aria-hidden dir="ltr">
                    −{saving.percent}%
                </bdi>
                <span className="sr-only">
                    {t('saving', {
                        amount: amountText(saving.savingCents, { locale }),
                    })}
                </span>
            </span>
        )
    );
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
    const saving = savingOf(dish);
    const deposit = depositText(dish.depositCents, depositMode, t, locale);

    return (
        <span className={cn(priceVariants({ look }), className)}>
            {(dish.priceFrom || saving) && (
                <>
                    <span
                        className={leadVariants({ look })}
                        data-slot="price-lead"
                    >
                        {dish.priceFrom && (
                            <span
                                className={cn(
                                    saving &&
                                        look === PriceLook.Card &&
                                        'max-[350px]:sr-only',
                                )}
                            >
                                {t('from')}
                            </span>
                        )}
                        {dish.priceFrom && saving && ' '}
                        <OldPrice cents={saving && saving.wasCents * pieces} />
                    </span>{' '}
                </>
            )}
            <span className={cn(saving && 'text-primary-700')}>
                {amountText(nowCents * pieces, { locale })}
            </span>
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
