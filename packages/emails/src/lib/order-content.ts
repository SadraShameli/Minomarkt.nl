import { amountText } from '@minomarkt/shared/amounts';
import {
    dateText,
    foreignLanguageName,
    momentText,
    percentText,
} from '@minomarkt/shared/format';
import { isolated } from '@minomarkt/shared/isolated';
import type { Photo } from '@minomarkt/shared/shapes/catalogue';
import type { OrderLine } from '@minomarkt/shared/shapes/order';
import { shownSums } from '@minomarkt/shared/shown-sums';
import { DEFAULT_LOCALE, type Locale } from '@minomarkt/shared/values/locale';
import {
    AmountPart,
    OrderState,
    PayMethod,
    PayState,
    POINTS_DISCOUNT,
    WayToPay,
} from '@minomarkt/shared/values/order';

import type { ShopDetails } from '../define.ts';
import { DashboardPage, inDashboard, pageOnSite } from './addresses.ts';
import { pickupText } from './dutch.ts';
import { ORDER_STATE_NAMES, PAY_METHOD_NAMES, SOURCE_NAMES } from './names.ts';
import {
    cancellationText,
    PAYMENT_TEXTS,
    REFUND_TEXTS,
} from './order-texts.ts';
import { textIn } from './text-in.ts';
import { type CustomerOrder, fullName, type ShopOrder } from './values.ts';

export type MailOrder = CustomerOrder | ShopOrder;

export interface Row {
    isLatin?: boolean;
    label: string;
    value: string;
}

export interface TotalRow extends Row {
    details: string;
    isTotal: boolean;
    was: string | null;
}

export interface Changed {
    now: string;
    was: string | null;
}

export interface DishRow {
    key: string;
    amount: string;
    choices: readonly string[];
    inPackage: boolean;
    mailNote: string;
    name: string;
    photo: Photo | null;
    pieces: Changed;
}

export interface PackageRow {
    key: string;
    amount: string;
    dishes: readonly DishRow[];
    name: string;
    saving: string | null;
}

export type ContentRow = DishRow | PackageRow;

export interface OrderContent {
    address: string;
    card: readonly Row[];
    facts: readonly Row[];
    note: string;
    number: string;
    placedOn: string;
    rows: readonly ContentRow[];
    totals: readonly TotalRow[];
}

interface Wording {
    amount: (cents: number) => string;
    locale: Locale;
    t: ReturnType<typeof textIn<'order'>>;
}

function wordingIn(locale: Locale): Wording {
    return {
        amount: (cents) => amountText(cents, { locale }),
        locale,
        t: textIn(locale, 'order'),
    };
}

function isForShop(order: MailOrder): order is ShopOrder {
    return 'origin' in order;
}

function sum(numbers: readonly number[]): number {
    return numbers.reduce((total, one) => total + one, 0);
}

function goodsOf(line: Pick<OrderLine, 'amounts'>) {
    return line.amounts.filter(({ part }) => part === AmountPart.Goods);
}

function changed(was: string, now: string): Changed {
    return { now, was: was === now ? null : was };
}

function choiceLines({ choices }: OrderLine, { t }: Wording): string[] {
    const groups = Map.groupBy(choices, ({ groupTitle }) => groupTitle);
    return [...groups].map(
        ([title, chosen]) =>
            `${title}: ${chosen.map(({ label }) => label).join(t('comma'))}`,
    );
}

function dishRow(line: OrderLine, order: MailOrder, wording: Wording): DishRow {
    const gross = sum(goodsOf(line).map(({ grossCents }) => grossCents));
    const number =
        isForShop(order) && line.productNumber
            ? ` (#${line.productNumber})`
            : '';

    return {
        key: line.id,
        amount: wording.amount(gross),
        choices: choiceLines(line, wording),
        inPackage: line.package !== null,
        mailNote: order.payState === PayState.ToPay ? '' : line.mailNote,
        name: `${line.name}${number}`,
        photo: line.photo,
        pieces: changed(
            `${line.pieces}`,
            `${line.pieces - line.refundedPieces}`,
        ),
    };
}

function contentRows(order: MailOrder, wording: Wording): ContentRow[] {
    const { amount } = wording;
    const { amounts, lines } = order;
    const shown = new Set<string>();

    return lines.flatMap((line): ContentRow[] => {
        const part = line.package;
        if (part === null) {
            return [dishRow(line, order, wording)];
        }
        if (shown.has(part.key)) {
            return [];
        }
        shown.add(part.key);

        const inPackage = lines.filter((one) => one.package?.key === part.key);
        const saving =
            amounts.packages.find(({ key }) => key === part.key)?.savingCents ??
            0;
        const gross = sum(
            inPackage.flatMap(goodsOf).map(({ grossCents }) => grossCents),
        );

        return [
            {
                key: part.key,
                amount: amount(gross - saving),
                dishes: inPackage.map((one) => dishRow(one, order, wording)),
                name: part.name,
                saving: saving > 0 ? amount(saving) : null,
            },
        ];
    });
}

function discountRows({ amounts }: MailOrder, { amount, t }: Wording): Row[] {
    const coupons = amounts.coupons
        .filter(({ code }) => code !== POINTS_DISCOUNT)
        .map(({ cents, code }) => ({
            label: t('coupon', { code: code.toUpperCase() }),
            value: amount(-cents),
        }));
    const { pointsCents } = amounts.total;

    return pointsCents > 0
        ? [...coupons, { label: t('points'), value: amount(-pointsCents) }]
        : coupons;
}

function separateDeposit({ amounts }: MailOrder): number {
    return sum(
        amounts.rates
            .filter(({ part }) => part === AmountPart.Deposit)
            .map(({ grossCents }) => grossCents),
    );
}

export function refundedOf({ lines, removedDishes }: MailOrder): number {
    return sum(
        [...lines, ...removedDishes].map(({ refunded }) => refunded.netCents),
    );
}

function paidOn(order: MailOrder): string | null {
    return isForShop(order)
        ? (order.payments.find(({ paidAt }) => paidAt !== null)?.paidAt ?? null)
        : order.paidAt;
}

function noteOf(order: MailOrder): string {
    return isForShop(order)
        ? order.notes
              .filter(({ fromCustomer }) => fromCustomer)
              .map(({ text }) => text)
              .join('\n')
        : order.note;
}

function pointsRows(order: MailOrder, { t }: Wording): Row[] {
    const { points, state } = order;
    if (points === null) {
        return [];
    }

    const showsEarned = isForShop(order) || state === OrderState.PickedUp;
    const rows = [
        {
            label: t('facts.pointsExpected'),
            points: points.expected,
        },
        {
            label: t('facts.pointsEarned'),
            points: showsEarned ? points.earned : 0,
        },
        { label: t('facts.pointsSpent'), points: points.spent },
    ];

    return rows
        .filter((row) => row.points > 0)
        .map((row) => ({ label: row.label, value: `${row.points}` }));
}

function shopRows(order: MailOrder): Row[] {
    if (!isForShop(order)) {
        return [];
    }

    const { detail, source } = order.origin;
    const payments = order.payments
        .map(({ mollieNumber }) => mollieNumber)
        .filter((number) => number !== null);

    return [
        {
            label: 'Bestelbron',
            value: [SOURCE_NAMES[source], detail].filter(Boolean).join(' · '),
        },
        { label: 'Reden', value: cancellationText(order) },
        {
            label: 'Taal klant',
            value: foreignLanguageName(order.language) ?? 'Nederlands',
        },
        {
            label: 'Vermijdt',
            value: order.allergensToAvoid.map(({ name }) => name).join(', '),
        },
        { label: 'Transactiereferentie', value: payments.join('\n') },
        ...order.payments.map(({ state, startedAt, amountCents, method }) => ({
            label: method ? PAY_METHOD_NAMES[method] : 'Mollie',
            value: [
                PAYMENT_TEXTS[state],
                amountText(amountCents),
                momentText(startedAt),
            ].join(' · '),
        })),
        ...order.refunds.map(({ state, amountCents, reason, at }) => ({
            label: REFUND_TEXTS[state],
            value: [amountText(amountCents), momentText(at), reason]
                .filter(Boolean)
                .join(' · '),
        })),
        {
            label: 'Notities winkel',
            value: order.notes
                .filter(({ fromCustomer }) => !fromCustomer)
                .map(({ text }) => text)
                .join('\n'),
        },
    ];
}

function factRows(
    order: MailOrder,
    wording: Wording,
    refundedEarlierCents: number | undefined,
): Row[] {
    const { amount, locale, t } = wording;
    const { amounts, collector, contact, state } = order;
    const paid = paidOn(order);
    const refunded = refundedEarlierCents === undefined ? refundedOf(order) : 0;
    const included = separateDeposit(order) === 0 ? amounts.depositCents : 0;

    return [
        { label: t('facts.pickup'), value: t('facts.pickupInShop') },
        {
            label: t('facts.collector'),
            value: (collector?.name ?? '') || fullName(contact),
        },
        {
            isLatin: true,
            label: t('facts.phone'),
            value: (collector?.phone ?? '') || contact.phone,
        },
        {
            label: t('facts.placedOn'),
            value: momentText(order.placedAt, locale),
        },
        {
            label: t('facts.state'),
            value: isForShop(order)
                ? ORDER_STATE_NAMES[state]
                : t(`states.${state}`),
        },
        {
            label: t('facts.paidOn'),
            value: paid ? momentText(paid, locale) : '',
        },
        {
            label: t('facts.discounts'),
            value: discountRows(order, wording)
                .map(({ label, value }) => `${label}: ${value}`)
                .join('\n'),
        },
        {
            label: t('facts.deposit'),
            value: included > 0 ? amount(included) : '',
        },
        {
            label: t('facts.refunded'),
            value: refunded > 0 ? amount(refunded) : '',
        },
        ...pointsRows(order, wording),
        ...shopRows(order),
    ].filter(({ value }) => value !== '');
}

function vatText(
    { amounts, lines, removedDishes }: MailOrder,
    { amount, locale, t }: Wording,
): string {
    const parts = amounts.rates
        .filter(({ vatCents }) => vatCents > 0)
        .map(({ vatCents, vatRate }) => {
            const refunded = sum(
                [...lines, ...removedDishes]
                    .filter((dish) =>
                        goodsOf(dish).some(
                            (goods) => goods.vatRate === vatRate,
                        ),
                    )
                    .map(({ refunded: back }) => back.vatCents),
            );
            return t('vatPart', {
                amount: amount(vatCents - refunded),
                rate: isolated(percentText(vatRate, locale), locale),
            });
        });
    return parts.length > 0 ? t('vat', { parts: parts.join(t('comma')) }) : '';
}

function payMethodText(
    way: PayMethod | typeof WayToPay.Cash,
    { t }: Wording,
): string {
    switch (way) {
        case PayMethod.CreditCard: {
            return t('creditCard');
        }
        case WayToPay.Cash: {
            return t('cash');
        }
        case PayMethod.ApplePay:
        case PayMethod.Bancontact:
        case PayMethod.GooglePay:
        case PayMethod.Ideal:
        case PayMethod.PayPal: {
            return PAY_METHOD_NAMES[way];
        }
    }
}

function totalRows(
    order: MailOrder,
    wording: Wording,
    refundedEarlierCents = 0,
): TotalRow[] {
    const { amount, locale, t } = wording;
    const { amounts, method, openCents, owedCents, way } = order;
    const { couponCents, netCents, pointsCents } = amounts.total;
    const { looseSavingCents, removed, subtotalCents } = shownSums(order);
    const refunded = refundedOf(order);
    const refundedNow = refunded - refundedEarlierCents;
    const discount = couponCents + pointsCents;
    const deposit = separateDeposit(order);
    const wayName = method ?? (way === WayToPay.Cash ? way : null);
    const plain = (label: string, value: string): TotalRow => ({
        details: '',
        isTotal: false,
        label,
        value,
        was: null,
    });

    return [
        plain(t('totals.goods'), amount(subtotalCents)),
        ...removed.map(({ cents, name }) =>
            plain(
                t('totals.removed', { name: isolated(name, locale) }),
                amount(cents),
            ),
        ),
        plain(
            t('totals.packageDiscount'),
            looseSavingCents > 0 ? amount(-looseSavingCents) : '',
        ),
        plain(t('totals.discount'), discount > 0 ? amount(-discount) : ''),
        plain(t('totals.deposit'), deposit > 0 ? amount(deposit) : ''),
        plain(
            t('totals.refundedEarlier'),
            refundedEarlierCents > 0 ? amount(-refundedEarlierCents) : '',
        ),
        plain(t('totals.refund'), refundedNow > 0 ? amount(-refundedNow) : ''),
        {
            details: vatText(order, wording),
            isTotal: true,
            label: t('totals.total'),
            value: amount(netCents - refunded),
            was: refunded > 0 ? amount(netCents) : null,
        },
        plain(
            t('totals.method'),
            wayName ? payMethodText(wayName, wording) : '',
        ),
        plain(
            way === WayToPay.Cash ? t('totals.openCash') : t('totals.open'),
            openCents > 0 ? amount(openCents) : '',
        ),
        plain(t('totals.owed'), owedCents > 0 ? amount(owedCents) : ''),
    ].filter(({ value }) => value !== '');
}

export function orderContent(
    order: MailOrder,
    shop: ShopDetails,
    locale: Locale = DEFAULT_LOCALE,
    refundedEarlierCents?: number,
): OrderContent {
    const wording = wordingIn(locale);
    const { t } = wording;
    const { city, postcode, street } = shop.address;

    return {
        address: isForShop(order)
            ? inDashboard(DashboardPage.Orders, shop, order.id)
            : pageOnSite(order.address, shop, locale),
        card: [
            {
                label: t('card.moment'),
                value: order.pickup
                    ? pickupText(order.pickup, locale)
                    : t('card.noMoment'),
            },
            {
                isLatin: true,
                label: t('card.address'),
                value: [street, `${postcode} ${city}`.trim()]
                    .filter(Boolean)
                    .join('\n'),
            },
        ].filter(({ value }) => value !== ''),
        facts: factRows(order, wording, refundedEarlierCents),
        note: noteOf(order),
        number: order.number,
        placedOn: dateText(order.placedAt, locale),
        rows: contentRows(order, wording),
        totals: totalRows(order, wording, refundedEarlierCents),
    };
}
