import 'server-only';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { ComponentProps, ComponentType, ReactNode } from 'react';

import { PartMessages } from '~/components/part-messages';
import type { Button } from '~/components/ui/button';
import { OrderAgainButton } from '~/features/order-again';
import { readSettings } from '~/server/shop';

import type { AskedOrder } from './order-address';
import { OrderButtonLink, type OrderPlaces, placeOf } from './order-links';
import { CancelOrder, ChangeOrder } from './order-question';
import { OrderAction, type OrderButton } from './order-state';
import {
    OrderTile,
    OrderTiles,
    SignOf,
    TileGround,
    TileLabel,
    tileLook,
} from './order-tile';
import { readShopPages } from './shop-pages';

type ButtonLook = Pick<
    ComponentProps<typeof Button>,
    'className' | 'size' | 'variant'
>;

interface DoneHereProps extends ButtonLook {
    readonly children: ReactNode;
    readonly order: AskedOrder;
}

export interface UsableButton {
    readonly action: OrderAction;
    readonly label: string;
    readonly url: string | null;
}

const PAYMENTS: ReadonlySet<OrderAction> = new Set([
    OrderAction.ContinuePaying,
    OrderAction.OtherWay,
    OrderAction.Pay,
]);

const DONE_HERE: Readonly<
    Partial<Record<OrderAction, ComponentType<DoneHereProps>>>
> = {
    [OrderAction.Again]: OrderAgainButton,
    [OrderAction.Cancel]: CancelOrder,
    [OrderAction.Change]: ChangeOrder,
};

export function usableButtons(
    buttons: readonly OrderButton[],
    places: OrderPlaces,
): UsableButton[] {
    return buttons.flatMap((button) => {
        const { action, label } = button;
        const url = placeOf(button, places);
        return url === null && DONE_HERE[action] === undefined
            ? []
            : [{ action, label, url }];
    });
}

function OrderButtonItem({
    button: { action, label, url },
    ground,
    isOnDark,
    isTile,
    order,
}: {
    readonly button: UsableButton;
    readonly ground: TileGround;
    readonly isOnDark: boolean;
    readonly isTile: boolean;
    readonly order: AskedOrder;
}) {
    const usualVariant = isOnDark ? 'outline' : 'dark';
    const variant = PAYMENTS.has(action) ? 'default' : usualVariant;

    if (url !== null) {
        const link = {
            opensNewTab: action === OrderAction.Review,
            title: label,
            url,
        };
        return isTile ? (
            <OrderTile ground={ground} link={link} sign={action} />
        ) : (
            <OrderButtonLink link={link} sign={action} variant={variant} />
        );
    }
    const DoneHere = DONE_HERE[action];
    const look: ButtonLook = isTile ? tileLook(ground) : { variant };
    return (
        DoneHere && (
            <DoneHere order={order} {...look}>
                {isTile ? (
                    <TileLabel ground={ground} sign={action}>
                        {label}
                    </TileLabel>
                ) : (
                    <>
                        <SignOf sign={action} />
                        {label}
                    </>
                )}
            </DoneHere>
        )
    );
}

export function OrderButtonItems({
    buttons,
    ground = TileGround.Card,
    isAllTiles = false,
    isOnDark = false,
    order,
}: {
    readonly buttons: readonly UsableButton[];
    readonly ground?: TileGround;
    readonly isAllTiles?: boolean;
    readonly isOnDark?: boolean;
    readonly order: AskedOrder;
}) {
    return buttons.map((button, place) => (
        <OrderButtonItem
            button={button}
            ground={ground}
            isOnDark={isOnDark}
            isTile={isAllTiles || place > 0}
            key={button.action}
            order={order}
        />
    ));
}

export async function OrderButtons({
    access,
    buttons,
}: {
    readonly access: AskedOrder;
    readonly buttons: readonly OrderButton[];
}) {
    const [settings, pages] = await Promise.all([
        readSettings(),
        readShopPages(),
    ]);
    const googleUrl = isProblem(settings) ? '' : settings.reviews.googleUrl;
    const usable = usableButtons(buttons, { googleUrl, order: access, pages });
    return (
        usable.length > 0 && (
            <PartMessages parts={['order']}>
                <OrderTiles>
                    <OrderButtonItems buttons={usable} order={access} />
                </OrderTiles>
            </PartMessages>
        )
    );
}
