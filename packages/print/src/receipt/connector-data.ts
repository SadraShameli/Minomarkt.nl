import { amountText } from '@minomarkt/shared/amounts';
import type {
    DocumentReference,
    Receipt,
    ReceiptData,
} from '@minomarkt/shared/shapes/receipt';
import {
    AmountPart,
    DocumentKind,
    PayState,
} from '@minomarkt/shared/values/order';

import {
    dateText,
    DOCUMENT_NAMES,
    momentText,
    paidBackText,
    payStateText,
    pickupText,
    rateText,
    RECEIPT_TEXTS,
    wayText,
} from './texts.ts';

const COLUMNS = 48;
const SEPARATOR = ': ';
const SPACES = /[ \t\r\n]+/;

export type ReceiptContent = Omit<Receipt, 'data'>;

export interface ReceiptRow {
    readonly label: string;
    readonly value: string;
}

function referenceText({ madeOn, number }: DocumentReference): string {
    return `${number} van ${dateText(madeOn)}`;
}

function isFilled({ value }: ReceiptRow): boolean {
    return value.trim() !== '';
}

function paymentRows(content: ReceiptContent): ReceiptRow[] {
    const { kind, method, openCents, payState, way } = content;
    return kind === DocumentKind.RefundReceipt
        ? [
              {
                  label: RECEIPT_TEXTS.paidBackBy,
                  value: paidBackText(way, method),
              },
          ]
        : [
              { label: RECEIPT_TEXTS.payment, value: wayText(way, method) },
              {
                  label: RECEIPT_TEXTS.payState,
                  value: payStateText(payState, openCents),
              },
          ];
}

export function settledRows({
    kind,
    openCents,
    paidCents,
    payState,
}: ReceiptContent): ReceiptRow[] {
    if (kind === DocumentKind.RefundReceipt || payState === PayState.ToPay) {
        return [];
    }
    if (openCents < 0) {
        return [
            {
                label: RECEIPT_TEXTS.refundOnItsWay,
                value: amountText(0 - openCents),
            },
        ];
    }
    return openCents === 0
        ? []
        : [
              {
                  label: RECEIPT_TEXTS.alreadyPaid,
                  value: paidCents > 0 ? amountText(paidCents) : '',
              },
              { label: RECEIPT_TEXTS.toPay, value: amountText(openCents) },
          ].filter(isFilled);
}

export function detailRows(content: ReceiptContent): ReceiptRow[] {
    const { belongsTo, customer, kind, pickup, replaces } = content;
    return [
        { label: DOCUMENT_NAMES[kind], value: content.number },
        { label: RECEIPT_TEXTS.date, value: dateText(content.madeOn) },
        {
            label: RECEIPT_TEXTS.replaces,
            value: replaces === null ? '' : referenceText(replaces),
        },
        ...belongsTo.map((reference) => ({
            label: RECEIPT_TEXTS.belongsTo,
            value: referenceText(reference),
        })),
        { label: RECEIPT_TEXTS.customer, value: customer?.name ?? '' },
        { label: RECEIPT_TEXTS.phone, value: customer?.phone ?? '' },
        {
            label: RECEIPT_TEXTS.pickup,
            value: pickup === null ? '' : pickupText(pickup),
        },
        ...paymentRows(content),
    ].filter(isFilled);
}

export function buyerRows({
    buyer,
}: Pick<ReceiptContent, 'buyer'>): ReceiptRow[] {
    return buyer === null
        ? []
        : [
              { label: RECEIPT_TEXTS.buyer, value: buyer.company },
              {
                  label: RECEIPT_TEXTS.address,
                  value: `${buyer.street}, ${buyer.postcode} ${buyer.city}`,
              },
              { label: RECEIPT_TEXTS.buyerVat, value: buyer.vat ?? '' },
              { label: RECEIPT_TEXTS.reference, value: buyer.reference ?? '' },
          ].filter(isFilled);
}

export function sellerRows({ seller }: ReceiptContent): ReceiptRow[] {
    const { city, kvk, legalName, postcode, street, vat } = seller;
    return [
        { label: RECEIPT_TEXTS.legalName, value: legalName ?? '' },
        {
            label: RECEIPT_TEXTS.address,
            value: [street, `${postcode} ${city}`.trim()]
                .filter(Boolean)
                .join(', '),
        },
        { label: RECEIPT_TEXTS.kvk, value: kvk },
        { label: RECEIPT_TEXTS.vat, value: vat ?? '' },
    ].filter(isFilled);
}

export function discountRows(content: ReceiptContent): ReceiptRow[] {
    const { coupons, depositCents, packageDiscounts, pointsCents } = content;
    return [
        ...packageDiscounts.map(({ cents, name }) => ({
            cents: 0 - cents,
            label: `${RECEIPT_TEXTS.packageDiscount} ${name}`.trim(),
        })),
        ...coupons.map(({ cents, code }) => ({
            cents: 0 - cents,
            label:
                code === ''
                    ? RECEIPT_TEXTS.discount
                    : `${RECEIPT_TEXTS.coupon} ${code.toUpperCase()}`,
        })),
        { cents: 0 - pointsCents, label: RECEIPT_TEXTS.points },
        { cents: depositCents, label: RECEIPT_TEXTS.deposit },
    ]
        .filter(({ cents }) => cents !== 0)
        .map(({ cents, label }) => ({ label, value: amountText(cents) }));
}

export function rateLabel({
    part,
    vatRate,
}: ReceiptContent['rates'][number]): string {
    return part === AmountPart.Deposit
        ? `${rateText(vatRate)} (statiegeld)`
        : rateText(vatRate);
}

function vatRows({ rates }: ReceiptContent): ReceiptRow[] {
    return rates.flatMap((rate) => [
        {
            label: `${RECEIPT_TEXTS.withoutVat} ${rateLabel(rate)}`,
            value: amountText(rate.baseCents),
        },
        {
            label: `${RECEIPT_TEXTS.vatInside} ${rateLabel(rate)}`,
            value: amountText(rate.vatCents),
        },
    ]);
}

export function totalLabel({ kind }: Pick<ReceiptContent, 'kind'>): string {
    return kind === DocumentKind.RefundReceipt
        ? RECEIPT_TEXTS.refundTotal
        : RECEIPT_TEXTS.total;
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

export function connectorData(content: ReceiptContent): ReceiptData {
    return {
        brand: content.seller.name,
        number: content.orderNumber,
        createdLabel: momentText(content.orderedAt),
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
                    key: groupTitle || RECEIPT_TEXTS.choice,
                    value: label,
                })),
                ...(line.packageName === null
                    ? []
                    : [
                          {
                              key: RECEIPT_TEXTS.package,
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
