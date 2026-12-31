import type { MessagesSettings } from '@minomarkt/shared/settings/messages';
import { AlertKind, MessageKind } from '@minomarkt/shared/values/message-kinds';

export const ON_THE_CARD: ReadonlySet<string> = new Set([
    AlertKind.OrderCancelled,
    AlertKind.OrderNew,
    AlertKind.WelcomeTwice,
]);

const WITHOUT_SWITCH: ReadonlySet<string> = new Set([
    MessageKind.ShopOrderNew,
    MessageKind.ShopOrderCancelled,
    MessageKind.ShopOrderFailed,
    MessageKind.ShopOrderDue,
    MessageKind.ShopPaymentCheck,
    MessageKind.ShopPaymentLate,
    MessageKind.ShopPaymentOutside,
    MessageKind.ShopRefundFailed,
    MessageKind.ShopWelcomeTwice,
    MessageKind.ShopSmsFailed,
    MessageKind.NewsletterConfirm,
    MessageKind.StockAlertBack,
    MessageKind.StockAlertConfirmed,
]);

export function hasOwnSwitch(kind: string): boolean {
    return !WITHOUT_SWITCH.has(kind);
}

export function isMessageOn(
    { kinds }: Pick<MessagesSettings, 'kinds'>,
    kind: MessageKind,
): boolean {
    return !hasOwnSwitch(kind) || kinds[kind];
}
