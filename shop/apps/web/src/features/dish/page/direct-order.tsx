'use client';

import type { Dish } from '@minomarkt/shared/shapes/catalogue';
import { DishUnit } from '@minomarkt/shared/values/catalogue';
import type { DepositMode } from '@minomarkt/shared/values/order';
import Link from 'next/link';
import {
    createContext,
    type FormEvent,
    type ReactNode,
    useContext,
    useRef,
    useState,
} from 'react';

import { Button } from '~/components/ui/button';
import {
    AmountField,
    amountText,
    canBeOrdered,
    DirectOrderField,
    DishPrice,
    LEAST_PIECES,
    MOST_PIECES,
    OrderButton,
    PriceLook,
    priceNow,
    useOrderActions,
    useVisitor,
} from '~/features/menu';
import { holdPress } from '~/lib/press-guard';
import { cn } from '~/lib/utils';

export const DishAction = {
    Browse: 'browse',
    Direct: 'direct',
    Window: 'window',
} as const;

export type DishAction = (typeof DishAction)[keyof typeof DishAction];

interface ChosenPieces {
    readonly pieces: number;
    readonly setPieces: (pieces: number) => void;
}

interface DirectOrderProps {
    readonly className?: string;
    readonly dish: Dish;
    readonly showsTotal?: boolean;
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

function useDishPieces(): ChosenPieces {
    const chosen = useContext(PiecesContext);
    if (chosen === null) {
        throw new Error('The amount of a dish needs DishPieces around it.');
    }
    return chosen;
}

export function useDishAction(dish: Dish): DishAction {
    const { conflictsOf, mayOrder } = useVisitor();
    if (!mayOrder || !canBeOrdered(dish) || conflictsOf(dish).length > 0) {
        return DishAction.Browse;
    }
    return dish.hasChoices ? DishAction.Window : DishAction.Direct;
}

export function mostPieces({
    onePerOrder,
    stock,
}: Pick<Dish, 'onePerOrder' | 'stock'>): number {
    return onePerOrder
        ? LEAST_PIECES
        : Math.max(LEAST_PIECES, Math.min(MOST_PIECES, stock ?? MOST_PIECES));
}

export function PagePrice({
    depositMode,
    dish,
}: {
    readonly depositMode: DepositMode;
    readonly dish: Dish;
}) {
    const { pieces } = useDishPieces();

    return (
        <p aria-live="polite">
            <DishPrice
                className="max-desktop:*:hidden max-desktop:*:data-[slot=price-deposit]:mt-[9px] max-desktop:*:data-[slot=price-deposit]:block"
                depositMode={depositMode}
                dish={{ ...dish, depositCents: dish.depositCents * pieces }}
                look={PriceLook.Page}
                pieces={pieces}
                showsUnit={dish.unit === DishUnit.Kilo}
            />
        </p>
    );
}

function DirectOrder({
    className,
    dish,
    showsTotal = false,
}: DirectOrderProps) {
    const { addDish, addDishWithoutScripts } = useOrderActions();
    const { pieces, setPieces } = useDishPieces();
    const [isSending, setIsSending] = useState(false);
    const isWaiting = useRef(false);
    const cents = priceNow(dish);

    async function order(): Promise<void> {
        const release = holdPress();
        isWaiting.current = true;
        setIsSending(true);
        try {
            await addDish({ choices: [], dishId: dish.id, pieces });
        } finally {
            isWaiting.current = false;
            setIsSending(false);
            release();
        }
    }

    function submit(event: FormEvent): void {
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
                className="bg-(--stepper-color) [&_button]:hover:enabled:bg-(--stepper-hover) [&_button]:focus-visible:bg-(--stepper-hover) [&_button]:active:enabled:bg-(--stepper-hover)"
                label={`Aantal ${dish.name}`}
                most={mostPieces(dish)}
                name={DirectOrderField.Pieces}
                onChange={setPieces}
            />
            <Button
                aria-disabled={isSending}
                className="h-(--stepper-size,var(--spacing-size-60)) px-(--order-room)"
                type="submit"
            >
                Bestellen
                {showsTotal && cents !== null && (
                    <span className="font-extrabold tabular-nums">
                        {amountText(cents * pieces)}
                    </span>
                )}
            </Button>
        </form>
    );
}

export function DishOrder({
    buttonClassName,
    className,
    dish,
    showsTotal,
}: DishOrderProps) {
    switch (useDishAction(dish)) {
        case DishAction.Browse:
            return (
                <Button
                    className={buttonClassName}
                    nativeButton={false}
                    render={<Link href="/producten/" />}
                    variant="dark"
                >
                    Bekijk alle gerechten
                </Button>
            );
        case DishAction.Direct:
            return (
                <DirectOrder
                    className={className}
                    dish={dish}
                    showsTotal={showsTotal}
                />
            );
        case DishAction.Window:
            return <OrderButton className={buttonClassName} dish={dish} />;
    }
}
