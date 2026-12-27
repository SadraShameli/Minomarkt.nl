import type { MessagesSettings } from '@minomarkt/shared/settings/messages';
import {
    AlertKind,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

const GOES_WITH_ITS_BUTTON: ReadonlySet<string> = new Set([
    AlertKind.Withdrawal,
    MessageKind.ShopWithdrawal,
    MessageKind.StockAlertBack,
    MessageKind.StockAlertConfirmed,
    MessageKind.WithdrawalReceived,
]);

export function hasOwnSwitch(kind: string): boolean {
    return !GOES_WITH_ITS_BUTTON.has(kind);
}

export function isMessageOn(
    { kinds }: Pick<MessagesSettings, 'kinds'>,
    kind: MessageKind,
): boolean {
    return !hasOwnSwitch(kind) || kinds[kind];
}

export function isChatAlertOn(
    { chatAlerts }: Pick<MessagesSettings, 'chatAlerts'>,
    kind: AlertKind,
): boolean {
    return !hasOwnSwitch(kind) || chatAlerts[kind];
}
