'use client';

import { amountText } from '@minomarkt/shared/amounts';
import { DishUnit } from '@minomarkt/shared/values/catalogue';
import { DepositMode } from '@minomarkt/shared/values/order';
import { useLocale, useTranslations } from 'next-intl';
import {
    createContext,
    type ReactNode,
    type SubmitEvent,
    useContext,
    useRef,
    useState,
} from 'react';

import { PageBar } from '~/components/frame/page-bar';
import { OrderPageLink } from '~/components/page/order-page-link';
import { Button } from '~/components/ui/button';
import {
    AmountField,
    canBeOrdered,
    CartLinkAbove,
    CartLinkBar,
    DirectOrderField,
    DishPrice,
    DishSaving,
    LEAST_PIECES,
    MOST_PIECES,
    OrderButton,
    PriceLook,
    priceNow,
    seenDish,
    useDishNow,
    useIsPriceOfNow,
    useOrderActions,
    useVisitor,
} from '~/features/menu';
import { holdPress } from '~/lib/press-guard';
import { cn } from '~/lib/utils';

import type { PageDish } from './page-dish';

const DishAction = {
    Browse: 'browse',
    Direct: 'direct',
    Window: 'window',
} as const;

type DishAction = (typeof DishAction)[keyof typeof DishAction];

interface ChosenPieces {
    readonly pieces: number;
    readonly setPieces: (pieces: number) => void;
}

interface DirectOrderProps {
    readonly className?: string | undefined;
    readonly dish: PageDish;
    readonly showsTotal?: boolean | undefined;
}

interface DishOrderProps extends DirectOrderProps {
    readonly buttonClassName?: string;
}

const PiecesContext = createContext<ChosenPieces | null>(null);

export function DishPieces({ children }: { readonly children: ReactNode }) {
    const [pieces, setPieces] = useState(LEAST_PIECES);

    return (
        <PiecesContext value={{ pieces, setPieces }}>{children}</PiecesContext>
    );
}

function useDishPieces(dish: PageDish): ChosenPieces {
    const chosen = useContext(PiecesContext);
    if (chosen === null) {
        throw new Error('The amount of a dish needs DishPieces around it.');
    }
    return { ...chosen, pieces: Math.min(chosen.pieces, mostPieces(dish)) };
}

function useDishAction(dish: PageDish): DishAction {
    const { conflictsOf, mayOrder } = useVisitor();
    if (!mayOrder || !canBeOrdered(dish) || conflictsOf(dish).length > 0) {
        return DishAction.Browse;
    }
    return dish.hasChoices ? DishAction.Window : DishAction.Direct;
}

export function mostPieces({
    onePerOrder,
    stock,
}: Pick<PageDish, 'onePerOrder' | 'stock'>): number {
    return onePerOrder
        ? LEAST_PIECES
        : Math.max(LEAST_PIECES, Math.min(MOST_PIECES, stock ?? MOST_PIECES));
}

export function PagePrice({
    depositMode,
    dish: shown,
}: {
    readonly depositMode: DepositMode;
    readonly dish: PageDish;
}) {
    const dish = useDishNow(shown);
    const { pieces } = useDishPieces(dish);

    return (
        <p
            aria-live="polite"
            className="desktop:flex desktop:flex-wrap desktop:items-center desktop:gap-x-3.5 desktop:has-[del]:basis-full desktop:has-[del]:pb-3.5"
        >
            <DishPrice
                className="max-desktop:*:hidden max-desktop:*:data-[slot=price-deposit]:mt-[9px] max-desktop:*:data-[slot=price-deposit]:block"
                depositMode={depositMode}
                dish={{ ...dish, depositCents: dish.depositCents * pieces }}
                look={PriceLook.Page}
                pieces={pieces}
                showsUnit={dish.unit === DishUnit.Kilo}
            />
            <DishSaving
                className="max-desktop:hidden"
                dish={dish}
                pieces={pieces}
            />
        </p>
    );
}

function DirectOrder({
    className,
    dish,
    showsTotal = false,
}: DirectOrderProps) {
    const t = useTranslations('common');
    const locale = useLocale();
    const { addDish, addDishWithoutScripts } = useOrderActions();
    const { pieces, setPieces } = useDishPieces(dish);
    const [isSending, setIsSending] = useState(false);
    const isWaiting = useRef(false);
    const cents = priceNow(dish);
    const isPriceOfNow = useIsPriceOfNow(dish.id);

    async function order(): Promise<void> {
        const release = holdPress();
        isWaiting.current = true;
        setIsSending(true);
        try {
            await addDish(
                { choices: [], dishId: dish.id, pieces },
                seenDish(dish, [], isPriceOfNow),
            );
        } finally {
            isWaiting.current = false;
            setIsSending(false);
            release();
        }
    }

    function submit(event: SubmitEvent<HTMLFormElement>): void {
        event.preventDefault();
        if (!isWaiting.current) {
            void order();
        }
    }

    return (
        <form
            action={addDishWithoutScripts}
            className={cn('flex items-center', className)}
            onSubmit={submit}
        >
            <input
                name={DirectOrderField.DishId}
                type="hidden"
                value={dish.id}
            />
            <AmountField
                amount={pieces}
                className="bg-(--stepper-color) [&_button]:focus-visible:bg-(--stepper-hover) [&_button]:hover:enabled:bg-(--stepper-hover) [&_button]:active:enabled:bg-(--stepper-hover)"
                label={t('amount.ofDish', { dish: dish.name })}
                most={mostPieces(dish)}
                name={DirectOrderField.Pieces}
                onChange={setPieces}
            />
            <Button
                aria-disabled={isSending}
                className="h-(--stepper-size,var(--spacing-size-52-60)) px-(--order-room)"
                type="submit"
            >
                {t('order.action')}
                {showsTotal && cents !== null && (
                    <span className="font-extrabold tabular-nums">
                        {amountText(cents * pieces, { locale })}
                    </span>
                )}
            </Button>
        </form>
    );
}

export function DishOrder({
    buttonClassName,
    className,
    dish: shown,
    showsTotal,
}: DishOrderProps) {
    const t = useTranslations('common');
    const dish = useDishNow(shown);

    switch (useDishAction(dish)) {
        case DishAction.Browse: {
            return (
                <OrderPageLink className={buttonClassName} variant="dark">
                    {t('allDishes')}
                </OrderPageLink>
            );
        }
        case DishAction.Direct: {
            return (
                <DirectOrder
                    className={className}
                    dish={dish}
                    showsTotal={showsTotal}
                />
            );
        }
        case DishAction.Window: {
            return <OrderButton className={buttonClassName} dish={dish} />;
        }
    }
}

export function DishBar({ dish: shown }: { readonly dish: PageDish }) {
    const dish = useDishNow(shown);
    const isDirect = useDishAction(dish) === DishAction.Direct;

    return (
        <>
            <PageBar
                aria-label={dish.name}
                className={cn(
                    'items-center gap-3.5 desktop:hidden',
                    isDirect ? 'ps-1.5' : 'ps-space-18-22',
                )}
            >
                <CartLinkAbove />
                {!isDirect && (
                    <DishPrice
                        className="text-22-24 leading-[1.05] font-extrabold has-[del]:*:data-[slot=price-lead]:block"
                        depositMode={DepositMode.Off}
                        dish={dish}
                    />
                )}
                <DishOrder
                    buttonClassName="h-size-44-52 px-space-25-30 text-16-18"
                    className="gap-2 [--order-room:var(--spacing-space-20-24)] [--stepper-color:var(--color-primary-100)] [--stepper-hover:var(--color-primary-200)] [--stepper-size:var(--spacing-size-44-52)] max-[380px]:gap-1.5 max-[380px]:[--order-room:14px] max-[380px]:[--stepper-number:28px] [&_[type=submit]]:text-16-18 max-[380px]:[&_[type=submit]]:gap-[7px] max-[380px]:[&_[type=submit]]:text-[16px]"
                    dish={dish}
                    showsTotal
                />
            </PageBar>
            <CartLinkBar className="max-desktop:hidden" />
        </>
    );
}
