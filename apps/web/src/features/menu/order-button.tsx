'use client';

import type { Id } from '@minomarkt/shared/shapes/basics';
import type { DishCard } from '@minomarkt/shared/shapes/catalogue';
import { useTranslations } from 'next-intl';
import {
    type ComponentProps,
    type MouseEvent,
    type PointerEvent,
    type ReactNode,
    useEffect,
    useRef,
} from 'react';

import { Button } from '~/components/ui/button';
import {
    OPENER_MARK,
    openWindow,
    type PackageToOrder,
    prepareWindow,
    seePackage,
    WindowKind,
} from '~/features/dish';
import { holdPress } from '~/lib/press-guard';
import { cn } from '~/lib/utils';

import { LEAST_PIECES } from './amount-field';
import { canBeOrdered } from './availability-badge';
import { useDishNow, usePackageNow } from './menu-now';
import { useOrderActions } from './order-actions';
import { useVisitor } from './visitor';

const REST_MS = 80;

type OrderedDish = Pick<DishCard, 'address' | 'availability' | 'id'>;
type OrderedPackage = Omit<PackageToOrder, 'priceCents'>;

type ButtonLook = Omit<
    ComponentProps<typeof Button>,
    'onPointerDown' | 'onPointerEnter' | 'onPointerLeave' | 'type'
>;

interface OrderDishProps extends ButtonLook {
    readonly dish: OrderedDish;
    readonly startChoiceId?: Id;
}

interface OrderPackageProps extends ButtonLook {
    readonly offered: OrderedPackage;
    readonly picture?: ReactNode;
}

interface OpeningButtonProps extends ButtonLook {
    readonly address: string;
    readonly id: Id;
    readonly kind: WindowKind;
    readonly onOrder: (() => Promise<unknown>) | null;
    readonly picture?: ReactNode | undefined;
    readonly startChoiceId?: Id | undefined;
}

function OpeningButton({
    address,
    className,
    id,
    kind,
    onClick,
    onOrder,
    picture,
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
        void prepareWindow(kind, address);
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
                    : { address, kind, opener, picture },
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
    children,
    dish: shown,
    startChoiceId,
    ...look
}: OrderDishProps) {
    const t = useTranslations('common.order');
    const dish = useDishNow(shown);

    return canBeOrdered(dish) ? (
        <OpeningButton
            {...look}
            address={dish.address}
            id={dish.id}
            kind={WindowKind.Dish}
            onOrder={null}
            startChoiceId={startChoiceId}
        >
            {children ?? t('action')}
        </OpeningButton>
    ) : null;
}

function OrderPackage({
    children,
    offered,
    picture,
    ...look
}: OrderPackageProps) {
    const t = useTranslations('common.package');
    const { addPackage } = useOrderActions();
    const { address, available, id, itemIds, needsChoices } =
        usePackageNow(offered);

    return (
        <OpeningButton
            {...look}
            address={address}
            id={id}
            kind={WindowKind.Package}
            picture={picture}
            onOrder={
                needsChoices && available
                    ? null
                    : () =>
                          addPackage(
                              {
                                  items: itemIds.map((itemId) => ({
                                      choices: [],
                                      itemId,
                                  })),
                                  packageId: id,
                                  pieces: LEAST_PIECES,
                              },
                              seePackage(address),
                          )
            }
        >
            {children ?? t(needsChoices ? 'compose' : 'addWhole')}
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
