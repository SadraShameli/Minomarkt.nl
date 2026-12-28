import 'server-only';

import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';

import {
    type AskedOrder,
    payPageAddress,
    privateAddress,
} from './order-address';
import { OrderAction } from './order-kinds';
import type { OrderButton } from './order-state';
import { trustedPayAddress } from './pay/pay-address';
import type { ShopPages } from './shop-pages';
import type { UsableButton } from './shown-order';

const DONE_HERE: ReadonlySet<OrderAction> = new Set([
    OrderAction.Again,
    OrderAction.Cancel,
    OrderAction.Change,
]);

export interface OrderPlaces {
    readonly googleUrl: string;
    readonly order: AskedOrder;
    readonly pages: ShopPages;
}

function placeOf(
    { action, address }: OrderButton,
    { googleUrl, order, pages }: OrderPlaces,
): string | null {
    switch (action) {
        case OrderAction.Contact: {
            return pages.contactUrl;
        }
        case OrderAction.ContinuePaying: {
            return address === null ? null : trustedPayAddress(address);
        }
        case OrderAction.OtherWay:
        case OrderAction.Pay: {
            return payPageAddress(order);
        }
        case OrderAction.Refresh: {
            return privateAddress(order);
        }
        case OrderAction.Review: {
            return googleUrl || null;
        }
        case OrderAction.SignIn: {
            return accountAddress(AccountSection.Overview);
        }
        default: {
            return null;
        }
    }
}

export function usableButtons(
    buttons: readonly OrderButton[],
    places: OrderPlaces,
): UsableButton[] {
    return buttons.flatMap((button) => {
        const { action, label } = button;
        const url = placeOf(button, places);
        return url === null && !DONE_HERE.has(action)
            ? []
            : [{ action, label, url }];
    });
}
