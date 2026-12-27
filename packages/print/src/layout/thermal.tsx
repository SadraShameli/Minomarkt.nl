import { amountText } from '@minomarkt/shared/amounts';
import { choiceText } from '@minomarkt/shared/choices/choice-text';
import { momentText } from '@minomarkt/shared/format';
import type { Receipt } from '@minomarkt/shared/shapes/receipt';
import { Locale } from '@minomarkt/shared/values/locale';
import { DocumentKind } from '@minomarkt/shared/values/order';
import type { ReactNode } from 'react';

import {
    detailRows,
    discountRows,
    type ReceiptRow,
    sellerRows,
    settledRows,
    totalLabel,
} from '../receipt/connector-data.ts';
import { dutchReceipt } from '../texts/nl.ts';
import {
    InvoiceHeading,
    RefundHeading,
    TEST_BODY,
    TEST_NUMBER,
    VatTable,
} from './parts.tsx';

export const THERMAL_BODY =
    'm-0 w-[80mm] bg-white p-[4mm] font-thermal text-[12px]/[1.35] wrap-anywhere text-black';

function Divider() {
    return <hr className="my-[6px] border-t border-dashed border-black" />;
}

function Row({ label, value }: ReceiptRow) {
    return (
        <div className="my-[2px] flex justify-between gap-[8px]">
            <span className="wrap-break-word">{label}</span>
            <span className="min-w-0 text-right">{value}</span>
        </div>
    );
}

function Line({ line }: { readonly line: Receipt['lines'][number] }) {
    return (
        <>
            <div className="my-[3px] grid grid-cols-[auto_minmax(0,1fr)_auto] gap-[6px]">
                <span className="font-bold">
                    {line.pieces === null ? '' : `${line.pieces}×`}
                </span>
                <span>{line.name}</span>
                <span className="whitespace-nowrap tabular-nums">
                    {amountText(line.grossCents)}
                </span>
            </div>
            {line.choices.map((choice, place) => (
                <div className="pl-[18px] text-[10px]" key={place}>
                    {choiceText(choice)}
                </div>
            ))}
            {line.packageName !== null && (
                <div className="pl-[18px] text-[10px]">
                    {dutchReceipt.package}: {line.packageName}
                </div>
            )}
        </>
    );
}

function ThermalFrame({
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
            <div className="text-center text-[14px] font-bold">{brand}</div>
            <div className="my-[4px] text-center text-[22px] font-bold">
                {number}
            </div>
            <div className="mb-[4px] text-center text-[11px]">
                {createdLabel}
            </div>
            <Divider />
            {children}
        </>
    );
}

export function ThermalReceipt({ receipt }: { readonly receipt: Receipt }) {
    const { kind, lines, note, rates, seller, total } = receipt;
    const sellerLines = sellerRows(receipt);
    return (
        <ThermalFrame
            brand={seller.name}
            createdLabel={momentText(receipt.orderedAt)}
            number={`#${receipt.orderNumber}`}
        >
            {kind === DocumentKind.RefundReceipt && (
                <RefundHeading locale={Locale.Dutch} />
            )}
            {kind === DocumentKind.Invoice && (
                <InvoiceHeading buyer={receipt.buyer} locale={Locale.Dutch} />
            )}
            {detailRows(receipt).map((row) => (
                <Row key={`${row.label}:${row.value}`} {...row} />
            ))}
            <Divider />
            {lines.map((line, place) => (
                <Line key={place} line={line} />
            ))}
            <Divider />
            {discountRows(receipt).map((row) => (
                <Row key={row.label} {...row} />
            ))}
            {[
                {
                    label: totalLabel(receipt),
                    value: amountText(total.netCents),
                },
                ...settledRows(receipt),
            ].map(({ label, value }) => (
                <div
                    className="my-[2px] flex justify-between gap-[8px] text-[14px] font-bold"
                    key={label}
                >
                    <span>{label}</span>
                    <span>{value}</span>
                </div>
            ))}
            <div className="mt-[4px] text-[10px]">
                <VatTable locale={Locale.Dutch} rates={rates} />
            </div>
            {note !== '' && (
                <>
                    <Divider />
                    <div className="mt-[2px] font-bold">
                        {dutchReceipt.note}
                    </div>
                    <div className="text-[11px] whitespace-pre-wrap">
                        {note}
                    </div>
                </>
            )}
            {sellerLines.length > 0 && (
                <>
                    <Divider />
                    <div className="text-[10px]">
                        {sellerLines.map((row) => (
                            <Row key={row.label} {...row} />
                        ))}
                    </div>
                </>
            )}
        </ThermalFrame>
    );
}

export function ThermalTest(props: {
    readonly brand: string;
    readonly createdLabel: string;
}) {
    return (
        <ThermalFrame {...props} number={TEST_NUMBER}>
            <div className="text-center">{TEST_BODY}</div>
        </ThermalFrame>
    );
}
