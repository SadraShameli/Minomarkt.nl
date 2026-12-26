'use client';

import type { Id } from '@minomarkt/shared/shapes/basics';
import type { DishCard, Package } from '@minomarkt/shared/shapes/catalogue';
import {
    type ComponentProps,
    type MouseEvent,
    type PointerEvent,
    useEffect,
    useRef,
} from 'react';

import { Button } from '~/components/ui/button';
import {
    type DishInPackage,
    OPENER_MARK,
    openWindow,
    packageNeedsChoices,
    prepareWindow,
    WindowKind,
} from '~/features/dish';
import { holdPress } from '~/lib/press-guard';
import { cn } from '~/lib/utils';

import { LEAST_PIECES } from './amount-field';
import { canBeOrdered } from './availability-badge';
import { useOrderActions } from './order-actions';
import { useVisitor } from './visitor';

const REST_MS = 80;

type OrderedDish = Pick<
    DishCard,
    'address' | 'availability' | 'hasChoices' | 'id'
>;
type OrderedPackage = Pick<Package, 'address' | 'available' | 'id' | 'items'>;

type ButtonLook = Omit<
    ComponentProps<typeof Button>,
    'onPointerDown' | 'onPointerEnter' | 'onPointerLeave' | 'type'
>;

interface OrderDishProps extends ButtonLook {
    readonly dish: OrderedDish;
    readonly pieces?: number;
    readonly startChoiceId?: Id;
}

interface OrderPackageProps extends ButtonLook {
    readonly dishes: readonly DishInPackage[];
    readonly isShort?: boolean;
    readonly offered: OrderedPackage;
}

interface OpeningButtonProps extends ButtonLook {
    readonly address: string;
    readonly id: Id;
    readonly kind: WindowKind;
    readonly onOrder: (() => Promise<unknown>) | null;
    readonly startChoiceId?: Id | undefined;
}

function OpeningButton({
    address,
    className,
    id,
    kind,
    onClick,
    onOrder,
    startChoiceId,
    ...look
}: OpeningButtonProps) {
    const { isBusy } = useOrderActions();
    const rest = useRef<number>(undefined);
    const isAdding = useRef(false);
    const opensWindow = onOrder === null;

    useEffect(
        () => () => {
            window.clearTimeout(rest.current);
        },
        [],
    );

    function prepare(): void {
        if (opensWindow) {
            void prepareWindow(kind, address);
        }
    }

    function restOn({ pointerType }: PointerEvent): void {
        if (pointerType === 'mouse') {
            rest.current = window.setTimeout(prepare, REST_MS);
        }
    }

    async function addDirectly(order: () => Promise<unknown>): Promise<void> {
        const release = holdPress();
        isAdding.current = true;
        try {
            await order();
        } finally {
            isAdding.current = false;
            release();
        }
    }

    function press(event: MouseEvent<HTMLButtonElement>): void {
        if (onOrder === null) {
            const opener = event.currentTarget;
            void openWindow(
                kind === WindowKind.Dish
                    ? { address, kind, opener, startChoiceId }
                    : { address, kind, opener },
            );
        } else if (!isAdding.current && !isBusy(id)) {
            void addDirectly(onOrder);
        }
    }

    return (
        <Button
            {...look}
            {...(opensWindow
                ? { 'aria-haspopup': 'dialog', [OPENER_MARK]: id }
                : {})}
            className={cn('noscript:hidden', className)}
            onClick={(event) => {
                onClick?.(event);
                press(event);
            }}
            onPointerDown={prepare}
            onPointerEnter={restOn}
            onPointerLeave={() => {
                window.clearTimeout(rest.current);
            }}
        />
    );
}

function OrderDish({
    children = 'Bestellen',
    dish,
    pieces = LEAST_PIECES,
    startChoiceId,
    ...look
}: OrderDishProps) {
    const { addDish } = useOrderActions();

    return canBeOrdered(dish) ? (
        <OpeningButton
            {...look}
            address={dish.address}
            id={dish.id}
            kind={WindowKind.Dish}
            onOrder={
                dish.hasChoices
                    ? null
                    : () => addDish({ choices: [], dishId: dish.id, pieces })
            }
            startChoiceId={startChoiceId}
        >
            {children}
        </OpeningButton>
    ) : null;
}

function OrderPackage({
    children,
    dishes,
    isShort = false,
    offered,
    ...look
}: OrderPackageProps) {
    const { addPackage } = useOrderActions();
    const needsChoices = packageNeedsChoices(offered, dishes);
    const addText = isShort
        ? 'In winkelmandje'
        : 'Hele pakket in winkelmandje';

    return (
        <OpeningButton
            {...look}
            address={offered.address}
            id={offered.id}
            kind={WindowKind.Package}
            onOrder={
                needsChoices && offered.available
                    ? null
                    : () =>
                          addPackage({
                              items: offered.items.map(({ id }) => ({
                                  choices: [],
                                  itemId: id,
                              })),
                              packageId: offered.id,
                              pieces: LEAST_PIECES,
                          })
            }
        >
            {children ?? (needsChoices ? 'Stel samen' : addText)}
        </OpeningButton>
    );
}

export function OrderButton(props: OrderDishProps | OrderPackageProps) {
    const { mayOrder } = useVisitor();

    if (!mayOrder) {
        return null;
    }
    return 'dish' in props ? (
        <OrderDish {...props} />
    ) : (
        <OrderPackage {...props} />
    );
}
