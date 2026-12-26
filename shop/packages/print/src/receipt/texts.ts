import { toEuros } from '@minomarkt/money';
import { momentOf, SHOP_TIME_ZONE } from '@minomarkt/shared/dates';
import type { Moment, SignedCents } from '@minomarkt/shared/shapes/basics';
import type { ChosenTime } from '@minomarkt/shared/shapes/pickup';
import {
    DocumentKind,
    PayMethod,
    PayState,
    WayToPay,
} from '@minomarkt/shared/values/order';

export const RECEIPT_TEXTS = {
    address: 'Adres',
    alreadyPaid: 'Al betaald',
    amountHeading: 'Bedrag',
    belongsTo: 'Hoort bij',
    buyer: 'Bedrijf',
    buyerVat: 'Btw-nummer klant',
    choice: 'Keuze',
    coupon: 'Kortingscode',
    customer: 'Klant',
    date: 'Datum',
    deposit: 'Statiegeld',
    discount: 'Korting',
    erased: 'Verwijderd',
    itemHeading: 'Item',
    kvk: 'KvK',
    legalName: 'Bedrijfsnaam',
    lowerOrder: 'Verlaging van de bestelling',
    note: 'Opmerking',
    order: 'Bestelling',
    package: 'Pakket',
    packageDiscount: 'Pakketkorting',
    paidBackBy: 'Terugbetaald via',
    payState: 'Betaalstatus',
    payment: 'Betaling',
    phone: 'Telefoon',
    pickup: 'Afhaal',
    points: 'Mino Punten',
    quantityHeading: '#',
    reference: 'Kenmerk',
    refundOnItsWay: 'Terugbetaling onderweg',
    refundBody: 'Dit bedrag hebben we terugbetaald.',
    refundTotal: 'Totaal terugbetaald',
    replaces: 'Vervangt',
    test: 'TEST',
    testBody: 'Bonprinter werkt.',
    toPay: 'Nog te betalen',
    total: 'Totaal',
    vat: 'Btw-nummer',
    vatAmount: 'Btw',
    vatInside: 'Waarvan btw',
    withoutVat: 'Zonder btw',
} as const;

export const DOCUMENT_NAMES = {
    [DocumentKind.Receipt]: 'Bon',
    [DocumentKind.RefundReceipt]: 'Terugbetaalbon',
    [DocumentKind.Invoice]: 'Factuur',
} as const satisfies Readonly<Record<DocumentKind, string>>;

const PAY_STATE_NAMES = {
    [PayState.ToPay]: 'Niet betaald',
    [PayState.Paid]: 'Betaald',
    [PayState.PartRefunded]: 'Gedeeltelijk terugbetaald',
    [PayState.Refunded]: 'Terugbetaald',
    [PayState.ChargedBack]: 'Teruggeboekt',
} as const satisfies Readonly<Record<PayState, string>>;

const METHOD_NAMES = {
    [PayMethod.Ideal]: 'iDEAL',
    [PayMethod.CreditCard]: 'Creditcard',
    [PayMethod.Bancontact]: 'Bancontact',
    [PayMethod.ApplePay]: 'Apple Pay',
    [PayMethod.PayPal]: 'PayPal',
} as const satisfies Readonly<Record<PayMethod, string>>;

const PARTLY_PAID = 'Gedeeltelijk betaald';
const PAID_ONLINE = 'Online';
const PAID_IN_SHOP = 'Contant bij afhalen';
const PAID_BACK_IN_SHOP = 'Teruggegeven in de winkel';
const HUNDREDTHS = 100;
const FIXED_SPACE = '\u00A0';

const inShop = { timeZone: SHOP_TIME_ZONE } as const;

const euros = new Intl.NumberFormat('nl-NL', {
    currency: 'EUR',
    style: 'currency',
});
const percentages = new Intl.NumberFormat('nl-NL');
const dates = new Intl.DateTimeFormat('nl-NL', {
    ...inShop,
    day: 'numeric',
    month: 'long',
    year: 'numeric',
});
const pickupDays = new Intl.DateTimeFormat('nl-NL', {
    ...inShop,
    day: 'numeric',
    month: 'long',
    weekday: 'long',
});
const times = new Intl.DateTimeFormat('nl-NL', {
    ...inShop,
    hour: '2-digit',
    minute: '2-digit',
});

export function amountText(cents: SignedCents): string {
    return euros.format(Number(toEuros(cents)));
}

export function rateText(vatRate: number): string {
    return `${percentages.format(vatRate / HUNDREDTHS)}%`;
}

export function dateText(moment: Moment): string {
    return dates.format(new Date(moment));
}

export function momentText(moment: Moment): string {
    return `${dateText(moment)} · ${times.format(new Date(moment))}`;
}

export function pickupText({ day, end, start }: ChosenTime): string {
    const date = pickupDays.format(momentOf(day, '12:00'));
    return `${date} · ${start}${FIXED_SPACE}-${FIXED_SPACE}${end}`;
}

export function payStateText(state: PayState, openCents: number): string {
    return state === PayState.Paid && openCents > 0
        ? PARTLY_PAID
        : PAY_STATE_NAMES[state];
}

export function wayText(way: WayToPay, method: PayMethod | null): string {
    if (way === WayToPay.Cash) {
        return PAID_IN_SHOP;
    }
    return method === null ? PAID_ONLINE : METHOD_NAMES[method];
}

export function paidBackText(
    way: WayToPay,
    method: PayMethod | null,
): string {
    return way === WayToPay.Cash ? PAID_BACK_IN_SHOP : wayText(way, method);
}
