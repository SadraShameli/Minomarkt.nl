import { amountText } from '@minomarkt/shared/amounts';
import { choiceText } from '@minomarkt/shared/choices/choice-text';
import { momentText } from '@minomarkt/shared/format';
import { isolated } from '@minomarkt/shared/isolated';
import type { Receipt } from '@minomarkt/shared/shapes/receipt';
import type { Locale } from '@minomarkt/shared/values/locale';
import { DocumentKind } from '@minomarkt/shared/values/order';
import type { ReactNode } from 'react';

import {
    detailRows,
    discountRows,
    sellerRows,
    settledRows,
    totalLabel,
} from '../receipt/connector-data.ts';
import { savedText } from '../receipt/texts.ts';
import { receiptTextsIn } from '../texts/index.ts';
import { dutchReceipt } from '../texts/nl.ts';
import {
    InvoiceHeading,
    RefundHeading,
    TEST_BODY,
    TEST_NUMBER,
    VatTable,
} from './parts.tsx';

const CELL =
    'border-b border-dark-50 px-[2mm] py-[3mm] align-top wrap-anywhere';
const HEADING = `${CELL} text-[9pt] font-semibold text-dark-450`;
const AMOUNT = 'w-[30mm] text-end whitespace-nowrap tabular-nums';
const TOTAL =
    'border-t-2 border-black px-[2mm] pt-[4mm] pb-[3mm] text-end text-[14pt] font-bold';
const SETTLED = 'px-[2mm] pb-[3mm] text-end text-[14pt] font-bold';

export const A4_BODY =
    'mx-auto my-0 w-[210mm] max-w-full bg-white p-[clamp(16px,4vw,14mm)] font-sheet text-[11pt]/[1.45] text-black print:m-0 print:w-auto print:max-w-none print:box-decoration-clone print:p-[14mm]';

function Line({
    line,
    locale,
}: {
    readonly line: Receipt['lines'][number];
    readonly locale: Locale;
}) {
    const small = [
        ...line.choices.map((choice) => isolated(choiceText(choice), locale)),
        ...(line.packageName === null
            ? []
            : [
                  `${receiptTextsIn(locale).package}: ${isolated(line.packageName, locale)}`,
              ]),
    ];
    return (
        <tr className="break-inside-avoid">
            <td className={`${CELL} whitespace-nowrap tabular-nums`}>
                {line.pieces === null ? '' : `${line.pieces}×`}
            </td>
            <td className={CELL}>
                <span className="font-semibold">
                    {isolated(savedText(line.name, locale), locale)}
                </span>
                {small.map((text, place) => (
                    <div
                        className="mt-[1mm] text-[9pt] text-dark-450"
                        key={place}
                    >
                        {text}
                    </div>
                ))}
            </td>
            <td className={`${CELL} ${AMOUNT}`}>
                {amountText(line.grossCents, { locale })}
            </td>
        </tr>
    );
}

function A4Frame({
    brand,
    children,
    createdLabel,
    number,
    orderLabel,
}: {
    readonly brand: string;
    readonly children: ReactNode;
    readonly createdLabel: string;
    readonly number: string;
    readonly orderLabel: string;
}) {
    return (
        <>
            <header className="mb-[6mm] grid break-inside-avoid grid-cols-[minmax(0,1fr)_auto] items-start gap-[6mm] border-b-2 border-black pb-[5mm]">
                <h1 className="text-[18pt]/[1.2] font-bold wrap-anywhere">
                    {brand}
                </h1>
                <div className="text-end">
                    <p className="text-[9pt] text-dark-450">
                        {orderLabel}
                    </p>
                    <p className="my-[1mm] text-[24pt]/[1.2] font-bold tabular-nums">
                        {number}
                    </p>
                    <p className="text-[9pt] text-dark-450">{createdLabel}</p>
                </div>
            </header>
            {children}
        </>
    );
}

export function A4Receipt({
    locale,
    receipt,
}: {
    readonly locale: Locale;
    readonly receipt: Receipt;
}) {
    const texts = receiptTextsIn(locale);
    const { kind, lines, note, rates, seller, total } = receipt;
    const sellerLines = sellerRows(receipt, locale);
    return (
        <A4Frame
            brand={seller.name}
            createdLabel={momentText(receipt.orderedAt, locale)}
            number={isolated(`#${receipt.orderNumber}`, locale)}
            orderLabel={texts.order}
        >
            {kind === DocumentKind.RefundReceipt && (
                <RefundHeading locale={locale} />
            )}
            {kind === DocumentKind.Invoice && (
                <InvoiceHeading buyer={receipt.buyer} locale={locale} />
            )}
            <dl className="mb-[6mm] grid break-inside-avoid grid-cols-[35mm_minmax(0,1fr)] gap-x-[5mm] gap-y-[2mm]">
                {detailRows(receipt, locale).map(({ label, value }) => (
                    <div className="contents" key={`${label}:${value}`}>
                        <dt className="font-semibold text-dark-450">{label}</dt>
                        <dd className="wrap-anywhere">{value}</dd>
                    </div>
                ))}
            </dl>
            <table className="w-full table-fixed border-collapse">
                <thead>
                    <tr>
                        <th
                            className={`${HEADING} w-[12mm] text-start`}
                            scope="col"
                        >
                            {texts.quantityHeading}
                        </th>
                        <th className={`${HEADING} text-start`} scope="col">
                            {texts.itemHeading}
                        </th>
                        <th className={`${HEADING} ${AMOUNT}`} scope="col">
                            {texts.amountHeading}
                        </th>
                    </tr>
                </thead>
                <tbody>
                    {lines.map((line, place) => (
                        <Line key={place} line={line} locale={locale} />
                    ))}
                    {discountRows(receipt, locale).map(({ label, value }) => (
                        <tr className="break-inside-avoid" key={label}>
                            <td className={CELL} colSpan={2}>
                                {label}
                            </td>
                            <td className={`${CELL} ${AMOUNT}`}>{value}</td>
                        </tr>
                    ))}
                </tbody>
                <tfoot className="table-row-group">
                    <tr className="break-inside-avoid">
                        <td className={TOTAL} colSpan={2}>
                            {totalLabel(receipt, locale)}
                        </td>
                        <td
                            className={`${TOTAL} whitespace-nowrap tabular-nums`}
                        >
                            {amountText(total.netCents, { locale })}
                        </td>
                    </tr>
                    {settledRows(receipt, locale).map(({ label, value }) => (
                        <tr className="break-inside-avoid" key={label}>
                            <td className={SETTLED} colSpan={2}>
                                {label}
                            </td>
                            <td
                                className={`${SETTLED} whitespace-nowrap tabular-nums`}
                            >
                                {value}
                            </td>
                        </tr>
                    ))}
                </tfoot>
            </table>
            <section className="mt-[4mm] ms-auto w-[100mm] max-w-full break-inside-avoid text-[9pt] text-dark-450">
                <VatTable locale={locale} rates={rates} />
            </section>
            {note !== '' && (
                <section className="mt-[7mm] border-t border-dark-50 pt-[4mm]">
                    <h2 className="mb-[2mm] break-after-avoid-page text-[11pt] font-bold text-dark-450">
                        {texts.note}
                    </h2>
                    <p className="wrap-anywhere whitespace-pre-wrap" dir="auto">
                        {note}
                    </p>
                </section>
            )}
            {sellerLines.length > 0 && (
                <footer className="mt-[7mm] break-inside-avoid border-t border-dark-50 pt-[4mm] text-[9pt] text-dark-450">
                    {sellerLines.map(({ label, value }) => (
                        <p key={label}>
                            {label}: {value}
                        </p>
                    ))}
                </footer>
            )}
        </A4Frame>
    );
}

export function A4Test(props: {
    readonly brand: string;
    readonly createdLabel: string;
}) {
    return (
        <A4Frame
            {...props}
            number={TEST_NUMBER}
            orderLabel={dutchReceipt.order}
        >
            <p>{TEST_BODY}</p>
        </A4Frame>
    );
}
