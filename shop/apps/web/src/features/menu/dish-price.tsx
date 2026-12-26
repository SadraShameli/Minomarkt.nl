import { toEuros } from '@minomarkt/money';
import type { Cents } from '@minomarkt/shared/shapes/basics';
import type { DishCard } from '@minomarkt/shared/shapes/catalogue';
import { DishUnit } from '@minomarkt/shared/values/catalogue';
import { DepositMode } from '@minomarkt/shared/values/order';
import { cva } from 'class-variance-authority';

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
    'depositCents' | 'offer' | 'priceCents' | 'priceFrom' | 'unit'
>;

interface DishPriceProps {
    readonly className?: string;
    readonly depositMode: DepositMode;
    readonly dish: PricedDish;
    readonly look?: PriceLook;
    readonly pieces?: number;
    readonly showsUnit?: boolean;
}

const UNIT_TEXTS: Readonly<Record<DishUnit, string>> = {
    [DishUnit.Kilo]: 'per kilo',
    [DishUnit.Piece]: 'per stuk',
};

const euroFormat = new Intl.NumberFormat('nl-NL', {
    currency: 'EUR',
    style: 'currency',
});

const priceVariants = cva('tabular-nums', {
    variants: {
        look: {
            card: 'block text-[20px] leading-none font-extrabold tracking-[-0.02em] desktop:text-[25px]',
            page: 'flex flex-wrap items-baseline gap-x-space-12 text-48 leading-none font-extrabold tracking-[-0.02em] desktop:max-[1001px]:text-[34px]',
            plain: '',
            window: 'block text-24 font-extrabold',
        },
    },
});

const fromVariants = cva('text-15 font-semibold tracking-normal', {
    variants: {
        look: { card: 'mb-[3px] block', page: '', plain: '', window: '' },
    },
});

const wasVariants = cva('line-through', {
    variants: {
        look: {
            card: 'block text-15 font-semibold',
            page: 'text-24 font-semibold tracking-normal',
            plain: '',
            window: 'text-18 font-medium',
        },
    },
});

const noteVariants = cva('', {
    variants: {
        look: {
            card: 'mt-1 block text-12 leading-[1.2] font-medium tracking-normal text-primary-900',
            page: 'order-3 basis-full text-16 leading-[1.35] font-medium tracking-normal',
            plain: 'block text-12 font-medium text-primary-900',
            window: 'block text-16 font-medium',
        },
    },
});

export function amountText(cents: Cents): string {
    return euroFormat.format(Number(toEuros(cents)));
}

export function priceNow({
    offer,
    priceCents,
}: Pick<PricedDish, 'offer' | 'priceCents'>): Cents | null {
    return offer?.priceCents ?? priceCents;
}

export function depositText(
    depositCents: Cents,
    mode: DepositMode,
): string | null {
    if (mode === DepositMode.Off || depositCents === 0) {
        return null;
    }
    const sign = mode === DepositMode.Included ? 'incl.' : '+';
    return `${sign} ${amountText(depositCents)} statiegeld`;
}

export function DishPrice({
    className,
    depositMode,
    dish,
    look = PriceLook.Plain,
    pieces = 1,
    showsUnit = false,
}: DishPriceProps) {
    const nowCents = priceNow(dish);
    if (nowCents === null) {
        return null;
    }
    const wasCents = dish.offer?.wasCents ?? null;
    const deposit = depositText(dish.depositCents, depositMode);

    return (
        <span className={cn(priceVariants({ look }), className)}>
            {dish.priceFrom && (
                <>
                    <span className={fromVariants({ look })}>vanaf</span>{' '}
                </>
            )}
            {wasCents !== null && (
                <>
                    <del className={wasVariants({ look })}>
                        <span className="sr-only">
                            Oorspronkelijke prijs:{' '}
                        </span>
                        {amountText(wasCents * pieces)}
                    </del>{' '}
                </>
            )}
            <span>{amountText(nowCents * pieces)}</span>
            {showsUnit && (
                <span className={noteVariants({ look })}>
                    {' '}
                    {UNIT_TEXTS[dish.unit]}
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
