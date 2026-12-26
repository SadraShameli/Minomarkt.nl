import 'server-only';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { ComponentProps } from 'react';

import type { Button } from '~/components/ui/button';
import { OrderAgainButton } from '~/features/order-again';
import { readSettings } from '~/server/shop';

import type { AskedOrder } from './order-address';
import {
    ArrowLabel,
    OrderButtonLink,
    OrderLink,
    type OrderPlaces,
    placeOf,
} from './order-links';
import { OrderAction, type OrderButton } from './order-state';
import { readShopPages } from './shop-pages';

type ButtonLook = Pick<ComponentProps<typeof Button>, 'size' | 'variant'>;

export interface UsableButton {
    readonly action: OrderAction;
    readonly label: string;
    readonly url: string | null;
}

const AS_TEXT: ButtonLook = { size: 'link', variant: 'link' };

const PAYMENTS: readonly OrderAction[] = [
    OrderAction.ContinuePaying,
    OrderAction.OtherWay,
    OrderAction.Pay,
];

const DONE_HERE: readonly OrderAction[] = [OrderAction.Again];

export function usableButtons(
    buttons: readonly OrderButton[],
    places: OrderPlaces,
): UsableButton[] {
    return buttons.flatMap((button) => {
        const { action, label } = button;
        const url = placeOf(button, places);
        return url === null && !DONE_HERE.includes(action)
            ? []
            : [{ action, label, url }];
    });
}

function OrderButtonItem({
    button: { action, label, url },
    isOnDark,
    isText,
    order,
}: {
    readonly button: UsableButton;
    readonly isOnDark: boolean;
    readonly isText: boolean;
    readonly order: AskedOrder;
}) {
    const usualVariant = isOnDark ? 'outline' : 'dark';
    const variant = PAYMENTS.includes(action) ? 'default' : usualVariant;

    if (url !== null) {
        const link = {
            opensNewTab: action === OrderAction.Review,
            title: label,
            url,
        };
        return isText ? (
            <OrderLink link={link} />
        ) : (
            <OrderButtonLink link={link} variant={variant} />
        );
    }
    const look = isText ? AS_TEXT : { variant };
    const content = isText ? <ArrowLabel>{label}</ArrowLabel> : label;
    return (
        <OrderAgainButton order={order} {...look}>
            {content}
        </OrderAgainButton>
    );
}

export function OrderButtonItems({
    buttons,
    isAllText = false,
    isOnDark = false,
    order,
}: {
    readonly buttons: readonly UsableButton[];
    readonly isAllText?: boolean;
    readonly isOnDark?: boolean;
    readonly order: AskedOrder;
}) {
    return buttons.map((button, place) => (
        <OrderButtonItem
            button={button}
            isOnDark={isOnDark}
            isText={isAllText || place > 0}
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
            <div className="flex flex-wrap items-center gap-x-space-28 gap-y-2">
                <OrderButtonItems buttons={usable} order={access} />
            </div>
        )
    );
}
