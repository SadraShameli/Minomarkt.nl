import { dayWithoutYearText } from '@minomarkt/shared/format';
import { isolated } from '@minomarkt/shared/isolated';
import type { ChosenTime } from '@minomarkt/shared/shapes/cart-details';
import { DEFAULT_LOCALE, type Locale } from '@minomarkt/shared/values/locale';
import {
    DocumentKind,
    PayMethod,
    PayState,
    WayToPay,
} from '@minomarkt/shared/values/order';

import { receiptTextsIn } from '../texts/index.ts';

const DOCUMENTS = {
    [DocumentKind.Receipt]: 'receipt',
    [DocumentKind.RefundReceipt]: 'refundReceipt',
    [DocumentKind.Invoice]: 'invoice',
} as const satisfies Readonly<Record<DocumentKind, string>>;

const PAY_STATES = {
    [PayState.ToPay]: 'toPay',
    [PayState.Paid]: 'paid',
    [PayState.PartRefunded]: 'partRefunded',
    [PayState.Refunded]: 'refunded',
    [PayState.ChargedBack]: 'chargedBack',
} as const satisfies Readonly<Record<PayState, string>>;

const METHOD_NAMES: Readonly<
    Record<Exclude<PayMethod, typeof PayMethod.CreditCard>, string>
> = {
    [PayMethod.Ideal]: 'iDEAL',
    [PayMethod.Bancontact]: 'Bancontact',
    [PayMethod.ApplePay]: 'Apple Pay',
    [PayMethod.GooglePay]: 'Google Pay',
    [PayMethod.PayPal]: 'PayPal',
};

const FIXED_SPACE = '\u00A0';

export function documentName(
    kind: DocumentKind,
    locale: Locale = DEFAULT_LOCALE,
): string {
    return receiptTextsIn(locale).documents[DOCUMENTS[kind]];
}

export function pickupText(
    { day, end, start }: ChosenTime,
    locale: Locale = DEFAULT_LOCALE,
): string {
    const time = `${start}${FIXED_SPACE}-${FIXED_SPACE}${end}`;
    return `${dayWithoutYearText(day, locale)} · ${isolated(time, locale)}`;
}

export function payStateText(
    state: PayState,
    openCents: number,
    locale: Locale = DEFAULT_LOCALE,
): string {
    const { payStates } = receiptTextsIn(locale);
    return state === PayState.Paid && openCents > 0
        ? payStates.partPaid
        : payStates[PAY_STATES[state]];
}

export function wayText(
    way: WayToPay,
    method: PayMethod | null,
    locale: Locale = DEFAULT_LOCALE,
): string {
    const { ways } = receiptTextsIn(locale);
    if (way === WayToPay.Cash) {
        return ways.cash;
    }
    if (method === null) {
        return ways.online;
    }
    return method === PayMethod.CreditCard ? ways.card : METHOD_NAMES[method];
}

export function paidBackText(
    way: WayToPay,
    method: PayMethod | null,
    locale: Locale = DEFAULT_LOCALE,
): string {
    return way === WayToPay.Cash
        ? receiptTextsIn(locale).ways.backInShop
        : wayText(way, method, locale);
}

export function savedText(
    text: string,
    locale: Locale = DEFAULT_LOCALE,
): string {
    const saved = receiptTextsIn(DEFAULT_LOCALE);
    const { erased, lowerOrder } = receiptTextsIn(locale);
    if (text === saved.erased) {
        return erased;
    }
    return text === saved.lowerOrder ? lowerOrder : text;
}
