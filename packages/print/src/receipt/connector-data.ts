import { amountText } from '@minomarkt/shared/amounts';
import { dateText, momentText, percentText } from '@minomarkt/shared/format';
import { isolated } from '@minomarkt/shared/isolated';
import type {
    DocumentReference,
    Receipt,
    ReceiptData,
} from '@minomarkt/shared/shapes/receipt';
import { DEFAULT_LOCALE, type Locale } from '@minomarkt/shared/values/locale';
import {
    AmountPart,
    DocumentKind,
    PayState,
} from '@minomarkt/shared/values/order';

import { receiptTextsIn } from '../texts/index.ts';
import {
    documentName,
    paidBackText,
    payStateText,
    pickupText,
    savedText,
    wayText,
} from './texts.ts';

const CHOICE = 'Keuze';
const COLUMNS = 48;
const SEPARATOR = ': ';
const SPACES = /[ \t\r\n]+/;

export interface ReceiptRow {
    readonly label: string;
    readonly value: string;
}

function referenceText(
    { madeOn, number }: DocumentReference,
    locale: Locale,
): string {
    const { dated } = receiptTextsIn(locale);
    return `${isolated(number, locale)} ${dated} ${dateText(madeOn, locale)}`;
}

function isFilled({ value }: ReceiptRow): boolean {
    return value.trim() !== '';
}

function isolatedRow({ label, value }: ReceiptRow, locale: Locale): ReceiptRow {
    return { label, value: isolated(value, locale) };
}

function paymentRows(content: Receipt, locale: Locale): ReceiptRow[] {
    const texts = receiptTextsIn(locale);
    const { kind, method, openCents, payState, way } = content;
    return kind === DocumentKind.RefundReceipt
        ? [
              {
                  label: texts.paidBackBy,
                  value: paidBackText(way, method, locale),
              },
          ]
        : [
              {
                  label: texts.payment,
                  value: wayText(way, method, locale),
              },
              {
                  label: texts.payState,
                  value: payStateText(payState, openCents, locale),
              },
          ];
}

export function settledRows(
    {
        kind,
        openCents,
        owedCents,
        paidCents,
        payState,
        refundedCents,
        total,
    }: Receipt,
    locale: Locale = DEFAULT_LOCALE,
): ReceiptRow[] {
    const texts = receiptTextsIn(locale);
    if (kind === DocumentKind.RefundReceipt || payState === PayState.ToPay) {
        return [];
    }
    return [
        {
            cents: paidCents,
            isShown: openCents > 0 && paidCents > 0,
            label: texts.alreadyPaid,
        },
        {
            cents: refundedCents,
            isShown: refundedCents > 0,
            label: texts.payStates.refunded,
        },
        {
            cents: total.netCents - refundedCents,
            isShown: refundedCents > 0,
            label: texts.totalAfterRefund,
        },
        {
            cents: -openCents - owedCents,
            isShown: -openCents > owedCents,
            label: texts.refundOnItsWay,
        },
        { cents: owedCents, isShown: owedCents > 0, label: texts.owed },
        { cents: openCents, isShown: openCents > 0, label: texts.toPay },
    ]
        .filter(({ isShown }) => isShown)
        .map(({ cents, label }) => ({
            label,
            value: amountText(cents, { locale }),
        }));
}

export function detailRows(
    content: Receipt,
    locale: Locale = DEFAULT_LOCALE,
): ReceiptRow[] {
    const texts = receiptTextsIn(locale);
    const personText = (text = '') => isolated(savedText(text, locale), locale);
    const { belongsTo, customer, kind, pickup, replaces } = content;
    return [
        {
            label: documentName(kind, locale),
            value: isolated(content.number, locale),
        },
        { label: texts.date, value: dateText(content.madeOn, locale) },
        {
            label: texts.replaces,
            value: replaces === null ? '' : referenceText(replaces, locale),
        },
        ...belongsTo.map((reference) => ({
            label: texts.belongsTo,
            value: referenceText(reference, locale),
        })),
        { label: texts.customer, value: personText(customer?.name) },
        { label: texts.phone, value: personText(customer?.phone) },
        {
            label: texts.pickup,
            value: pickup === null ? '' : pickupText(pickup, locale),
        },
        ...paymentRows(content, locale),
    ].filter(isFilled);
}

export function buyerRows(
    { buyer }: Pick<Receipt, 'buyer'>,
    locale: Locale = DEFAULT_LOCALE,
): ReceiptRow[] {
    const texts = receiptTextsIn(locale);
    return buyer === null
        ? []
        : [
              { label: texts.buyer, value: buyer.company },
              {
                  label: texts.address,
                  value: `${buyer.street}, ${buyer.postcode} ${buyer.city}`,
              },
              { label: texts.buyerVat, value: buyer.vat ?? '' },
              { label: texts.reference, value: buyer.reference ?? '' },
          ]
              .filter(isFilled)
              .map((row) => isolatedRow(row, locale));
}

export function sellerRows(
    { seller }: Receipt,
    locale: Locale = DEFAULT_LOCALE,
): ReceiptRow[] {
    const texts = receiptTextsIn(locale);
    const { city, kvk, legalName, postcode, street, vat } = seller;
    return [
        { label: texts.legalName, value: legalName ?? '' },
        {
            label: texts.address,
            value: [street, `${postcode} ${city}`.trim()]
                .filter(Boolean)
                .join(', '),
        },
        { label: texts.kvk, value: kvk },
        { label: texts.vat, value: vat ?? '' },
    ]
        .filter(isFilled)
        .map((row) => isolatedRow(row, locale));
}

export function discountRows(
    content: Receipt,
    locale: Locale = DEFAULT_LOCALE,
): ReceiptRow[] {
    const texts = receiptTextsIn(locale);
    const {
        coupons,
        depositCents,
        packageDiscounts,
        pointsCents,
        removedDishes,
    } = content;
    return [
        ...removedDishes.map(({ grossCents, name }) => ({
            cents: grossCents,
            label: `${isolated(name, locale)} (${texts.removed})`,
        })),
        ...packageDiscounts.map(({ cents, name }) => ({
            cents: 0 - cents,
            label: `${texts.packageDiscount} ${isolated(name, locale)}`.trim(),
        })),
        ...coupons.map(({ cents, code }) => ({
            cents: 0 - cents,
            label:
                code === ''
                    ? texts.discount
                    : `${texts.coupon} ${isolated(code.toUpperCase(), locale)}`,
        })),
        { cents: 0 - pointsCents, label: texts.points },
        { cents: depositCents, label: texts.deposit },
    ]
        .filter(({ cents }) => cents !== 0)
        .map(({ cents, label }) => ({
            label,
            value: amountText(cents, { locale }),
        }));
}

export function rateLabel(
    { part, vatRate }: Receipt['rates'][number],
    locale: Locale = DEFAULT_LOCALE,
): string {
    const percent = percentText(vatRate, locale);
    return part === AmountPart.Deposit
        ? `${percent} (${receiptTextsIn(locale).depositInside})`
        : percent;
}

function vatRows({ rates }: Receipt): ReceiptRow[] {
    const texts = receiptTextsIn(DEFAULT_LOCALE);
    return rates.flatMap((rate) => [
        {
            label: `${texts.withoutVat} ${rateLabel(rate)}`,
            value: amountText(rate.baseCents),
        },
        {
            label: `${texts.vatInside} ${rateLabel(rate)}`,
            value: amountText(rate.vatCents),
        },
    ]);
}

export function totalLabel(
    { kind }: Pick<Receipt, 'kind'>,
    locale: Locale = DEFAULT_LOCALE,
): string {
    const texts = receiptTextsIn(locale);
    return kind === DocumentKind.RefundReceipt
        ? texts.refundTotal
        : texts.total;
}

function wrap(text: string, firstWidth: number, width: number): string[] {
    const lines: string[] = [];
    let line = '';
    let room = firstWidth;
    for (const word of text.trim().split(SPACES)) {
        const longer = line === '' ? word : `${line} ${word}`;
        if (longer.length <= room) {
            line = longer;
            continue;
        }
        lines.push(line);
        room = width;
        line = word;
        while (line.length > width) {
            lines.push(line.slice(0, width));
            line = line.slice(width);
        }
    }
    return [...lines, line];
}

function cutRow({ label, value }: ReceiptRow): ReceiptRow {
    const labelWidth = COLUMNS - SEPARATOR.length;
    const labelLines = wrap(label, labelWidth, labelWidth);
    const lastLabel = labelLines.at(-1) ?? '';
    return {
        label: labelLines.join('\n'),
        value: wrap(value, labelWidth - lastLabel.length, COLUMNS).join('\n'),
    };
}

export function orderMoment(
    { orderedAt }: Receipt,
    locale: Locale = DEFAULT_LOCALE,
): string {
    const { orderedOn } = receiptTextsIn(locale);
    return `${orderedOn} ${momentText(orderedAt, locale)}`;
}

export function connectorData(content: Receipt): ReceiptData {
    return {
        brand: content.seller.name,
        number: content.orderNumber,
        createdLabel: orderMoment(content),
        rows: [
            ...detailRows(content),
            ...settledRows(content),
            ...buyerRows(content),
            ...sellerRows(content),
        ].map(cutRow),
        items: content.lines.map((line) => ({
            qty: line.pieces ?? 1,
            name: line.name,
            amount: amountText(line.grossCents),
            meta: [
                ...line.choices.map(({ groupTitle, label }) => ({
                    key: groupTitle || CHOICE,
                    value: label,
                })),
                ...(line.packageName === null
                    ? []
                    : [
                          {
                              key: receiptTextsIn(DEFAULT_LOCALE).package,
                              value: line.packageName,
                          },
                      ]),
            ],
        })),
        fees: [...discountRows(content), ...vatRows(content)]
            .map(cutRow)
            .map(({ label, value }) => ({ label, amount: value })),
        total: amountText(content.total.netCents),
        note: content.note,
        i18n: { totalLabel: totalLabel(content) },
    };
}
