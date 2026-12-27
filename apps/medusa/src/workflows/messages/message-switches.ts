import type { MessagesSettings } from '@minomarkt/shared/settings/messages';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';

const GOES_WITH_ITS_BUTTON: ReadonlySet<string> = new Set([
    MessageKind.StockAlertBack,
    MessageKind.StockAlertConfirmed,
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
