import { amountText } from '@minomarkt/shared/amounts';
import { choiceText } from '@minomarkt/shared/choices/choice-text';
import type { Receipt } from '@minomarkt/shared/shapes/receipt';
import { DocumentKind } from '@minomarkt/shared/values/order';
import type { ReactNode } from 'react';

import {
    detailRows,
    discountRows,
    sellerRows,
    settledRows,
    totalLabel,
} from '../receipt/connector-data.ts';
import { momentText, RECEIPT_TEXTS } from '../receipt/texts.ts';
import { InvoiceHeading } from './invoice.tsx';
import { RefundHeading } from './refund.tsx';
import { VatTable } from './vat-table.tsx';

const CELL =
    'border-b border-dark-50 px-[2mm] py-[3mm] align-top wrap-anywhere';
const HEADING = `${CELL} text-[9pt] font-semibold text-dark-450`;
const AMOUNT = 'w-[30mm] text-right whitespace-nowrap tabular-nums';
const TOTAL =
    'border-t-2 border-black px-[2mm] pt-[4mm] pb-[3mm] text-right text-[14pt] font-bold';
const SETTLED = 'px-[2mm] pb-[3mm] text-right text-[14pt] font-bold';

export const A4_BODY =
    'mx-auto my-0 w-[210mm] max-w-full bg-white p-[clamp(16px,4vw,14mm)] font-sheet text-[11pt]/[1.45] text-black print:m-0 print:w-auto print:max-w-none print:box-decoration-clone print:p-[14mm]';

function Line({ line }: { readonly line: Receipt['lines'][number] }) {
    const small = [
        ...line.choices.map(choiceText),
        ...(line.packageName === null
            ? []
            : [`${RECEIPT_TEXTS.package}: ${line.packageName}`]),
    ];
    return (
        <tr className="break-inside-avoid">
            <td className={`${CELL} whitespace-nowrap tabular-nums`}>
                {line.pieces === null ? '' : `${line.pieces}×`}
            </td>
            <td className={CELL}>
                <span className="font-semibold">{line.name}</span>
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
                {amountText(line.grossCents)}
            </td>
        </tr>
    );
}

function A4Frame({
    brand,
    children,
    createdLabel,
    number,
}: {
    readonly brand: string;
    readonly children: ReactNode;
    readonly createdLabel: string;
    readonly number: string;
}) {
    return (
        <>
            <header className="mb-[6mm] grid break-inside-avoid grid-cols-[minmax(0,1fr)_auto] items-start gap-[6mm] border-b-2 border-black pb-[5mm]">
                <h1 className="text-[18pt]/[1.2] font-bold wrap-anywhere">
                    {brand}
                </h1>
                <div className="text-right">
                    <p className="text-[9pt] text-dark-450">
                        {RECEIPT_TEXTS.order}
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

export function A4Receipt({ receipt }: { readonly receipt: Receipt }) {
    const { kind, lines, note, rates, seller, total } = receipt;
    const sellerLines = sellerRows(receipt);
    return (
        <A4Frame
            brand={seller.name}
            createdLabel={momentText(receipt.orderedAt)}
            number={`#${receipt.orderNumber}`}
        >
            {kind === DocumentKind.RefundReceipt && <RefundHeading />}
            {kind === DocumentKind.Invoice && (
                <InvoiceHeading buyer={receipt.buyer} />
            )}
            <dl className="mb-[6mm] grid break-inside-avoid grid-cols-[35mm_minmax(0,1fr)] gap-x-[5mm] gap-y-[2mm]">
                {detailRows(receipt).map(({ label, value }) => (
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
                            className={`${HEADING} w-[12mm] text-left`}
                            scope="col"
                        >
                            {RECEIPT_TEXTS.quantityHeading}
                        </th>
                        <th className={`${HEADING} text-left`} scope="col">
                            {RECEIPT_TEXTS.itemHeading}
                        </th>
                        <th className={`${HEADING} ${AMOUNT}`} scope="col">
                            {RECEIPT_TEXTS.amountHeading}
                        </th>
                    </tr>
                </thead>
                <tbody>
                    {lines.map((line, place) => (
                        <Line key={place} line={line} />
                    ))}
                    {discountRows(receipt).map(({ label, value }) => (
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
                            {totalLabel(receipt)}
                        </td>
                        <td
                            className={`${TOTAL} whitespace-nowrap tabular-nums`}
                        >
                            {amountText(total.netCents)}
                        </td>
                    </tr>
                    {settledRows(receipt).map(({ label, value }) => (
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
            <section className="mt-[4mm] ml-auto w-[100mm] max-w-full break-inside-avoid text-[9pt] text-dark-450">
                <VatTable rates={rates} />
            </section>
            {note !== '' && (
                <section className="mt-[7mm] border-t border-dark-50 pt-[4mm]">
                    <h2 className="mb-[2mm] break-after-avoid-page text-[11pt] font-bold text-dark-450">
                        {RECEIPT_TEXTS.note}
                    </h2>
                    <p className="wrap-anywhere whitespace-pre-wrap">{note}</p>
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
        <A4Frame {...props} number={RECEIPT_TEXTS.test}>
            <p>{RECEIPT_TEXTS.testBody}</p>
        </A4Frame>
    );
}
