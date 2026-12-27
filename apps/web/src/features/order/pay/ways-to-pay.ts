import type { OrderingForSite } from '@minomarkt/shared/shapes/site-settings';
import { PayMethod, WayToPay } from '@minomarkt/shared/values/order';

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

const IN_SENTENCE: Readonly<Record<PayOption, string>> = {
    [PayMethod.Ideal]: 'met iDEAL of Wero',
    [PayMethod.CreditCard]: 'met kaart',
    [PayMethod.Bancontact]: 'met Bancontact',
    [PayMethod.ApplePay]: 'met Apple Pay',
    [PayMethod.PayPal]: 'met PayPal',
    [WayToPay.Cash]: 'contant bij het ophalen',
};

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

export function wayInSentence(chosen: ChosenWay): string {
    return IN_SENTENCE[optionOf(chosen)];
}

export function lastButtonText(
    place: PayPlace,
    totalCents: number,
    chosen: ChosenWay | null,
): string {
    if (totalCents === 0) {
        return 'Bestelling plaatsen';
    }
    const isInShop = chosen?.way === WayToPay.Cash;
    if (place === PayPlace.Order) {
        return isInShop ? 'Bestelling bevestigen' : 'Nu betalen';
    }
    return isInShop
        ? 'Bestellen en betalen bij afhalen'
        : 'Bestellen en betalen';
}
