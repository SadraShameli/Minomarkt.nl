import { amountText } from '@minomarkt/shared/amounts';
import type { Receipt } from '@minomarkt/shared/shapes/receipt';
import { DocumentKind } from '@minomarkt/shared/values/order';

import { buyerRows, rateLabel } from '../receipt/connector-data.ts';
import { DOCUMENT_NAMES, RECEIPT_TEXTS } from '../receipt/texts.ts';

export function InvoiceHeading({ buyer }: Pick<Receipt, 'buyer'>) {
    return (
        <section className="my-[1em] break-inside-avoid">
            <h2 className="text-[1.3em] font-bold">
                {DOCUMENT_NAMES[DocumentKind.Invoice]}
            </h2>
            {buyerRows({ buyer }).map(({ label, value }) => (
                <p className="wrap-anywhere" key={label}>
                    {label}: {value}
                </p>
            ))}
        </section>
    );
}

export function RefundHeading() {
    return (
        <section className="my-[1em] break-inside-avoid">
            <h2 className="text-[1.3em] font-bold">
                {DOCUMENT_NAMES[DocumentKind.RefundReceipt]}
            </h2>
            <p>{RECEIPT_TEXTS.refundBody}</p>
        </section>
    );
}

export function VatTable({ rates }: Pick<Receipt, 'rates'>) {
    return (
        <table className="w-full tabular-nums">
            <thead>
                <tr>
                    <th className="text-left font-bold" scope="col">
                        {RECEIPT_TEXTS.vatAmount}
                    </th>
                    <th className="text-right font-bold" scope="col">
                        {RECEIPT_TEXTS.withoutVat}
                    </th>
                    <th className="text-right font-bold" scope="col">
                        {RECEIPT_TEXTS.vatInside}
                    </th>
                </tr>
            </thead>
            <tbody>
                {rates.map((rate) => (
                    <tr key={`${rate.part}:${rate.vatRate}`}>
                        <td className="text-left">{rateLabel(rate)}</td>
                        <td className="text-right whitespace-nowrap">
                            {amountText(rate.baseCents)}
                        </td>
                        <td className="text-right whitespace-nowrap">
                            {amountText(rate.vatCents)}
                        </td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}
