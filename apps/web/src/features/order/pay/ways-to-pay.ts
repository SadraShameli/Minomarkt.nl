import type { OrderingForSite } from '@minomarkt/shared/shapes/site-settings';
import { PayMethod, WayToPay } from '@minomarkt/shared/values/order';

import type { Translator } from '~/lib/i18n/translator';

export const PayPlace = {
    Checkout: 'checkout',
    Order: 'order',
} as const;

export type PayPlace = (typeof PayPlace)[keyof typeof PayPlace];

export type ChosenWay =
    | { readonly method: null; readonly way: typeof WayToPay.Cash }
    | { readonly method: PayMethod; readonly way: typeof WayToPay.Online };

export type PayOption = PayMethod | typeof WayToPay.Cash;

export type WaysThatAreOn = Pick<OrderingForSite, 'payMethods' | 'waysToPay'>;

export function payOptions({
    payMethods,
    waysToPay,
}: WaysThatAreOn): PayOption[] {
    return [
        ...(waysToPay.includes(WayToPay.Online)
            ? Object.values(PayMethod).filter((method) =>
                  payMethods.includes(method),
              )
            : []),
        ...(waysToPay.includes(WayToPay.Cash) ? [WayToPay.Cash] : []),
    ];
}

export function optionOf(chosen: ChosenWay): PayOption {
    return chosen.method ?? WayToPay.Cash;
}

export function wayOf(option: PayOption): ChosenWay {
    return option === WayToPay.Cash
        ? { method: null, way: WayToPay.Cash }
        : { method: option, way: WayToPay.Online };
}

export function startWay(
    ways: WaysThatAreOn,
    earlier: PayOption | null,
): ChosenWay | null {
    const options = payOptions(ways);
    const option = options.find((one) => one === earlier) ?? options[0];
    return option === undefined ? null : wayOf(option);
}

export function wayInSentence(
    t: Translator<'order'>,
    chosen: ChosenWay,
): string {
    return t(`pay.sentence.${optionOf(chosen)}`);
}

export function lastButtonText(
    t: Translator<'order'>,
    place: PayPlace,
    totalCents: number,
    chosen: ChosenWay | null,
): string {
    if (totalCents === 0) {
        return t('pay.button.free');
    }
    const isInShop = chosen?.way === WayToPay.Cash;
    if (place === PayPlace.Order) {
        return t(isInShop ? 'pay.button.confirm' : 'pay.button.now');
    }
    return t(isInShop ? 'pay.button.cash' : 'pay.button.online');
}
