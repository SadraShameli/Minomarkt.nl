import { amountText } from '@minomarkt/shared/amounts';
import type { Receipt } from '@minomarkt/shared/shapes/receipt';
import type { Locale } from '@minomarkt/shared/values/locale';
import { DocumentKind } from '@minomarkt/shared/values/order';

import { buyerRows, rateLabel } from '../receipt/connector-data.ts';
import { documentName } from '../receipt/texts.ts';
import { receiptTextsIn } from '../texts/index.ts';

export const TEST_NUMBER = 'TEST';
export const TEST_BODY = 'Bonprinter werkt.';

interface PartProps {
    readonly locale: Locale;
}

export function InvoiceHeading({
    buyer,
    locale,
}: PartProps & Pick<Receipt, 'buyer'>) {
    return (
        <section className="my-[1em] break-inside-avoid">
            <h2 className="text-[1.3em] font-bold">
                {documentName(DocumentKind.Invoice, locale)}
            </h2>
            {buyerRows({ buyer }, locale).map(({ label, value }) => (
                <p className="wrap-anywhere" key={label}>
                    {label}: {value}
                </p>
            ))}
        </section>
    );
}

export function RefundHeading({ locale }: PartProps) {
    return (
        <section className="my-[1em] break-inside-avoid">
            <h2 className="text-[1.3em] font-bold">
                {documentName(DocumentKind.RefundReceipt, locale)}
            </h2>
            <p>{receiptTextsIn(locale).refundBody}</p>
        </section>
    );
}

export function VatTable({
    locale,
    rates,
}: PartProps & Pick<Receipt, 'rates'>) {
    const texts = receiptTextsIn(locale);
    return (
        <table className="w-full tabular-nums">
            <thead>
                <tr>
                    <th className="text-start font-bold" scope="col">
                        {texts.vatAmount}
                    </th>
                    <th className="text-end font-bold" scope="col">
                        {texts.withoutVat}
                    </th>
                    <th className="text-end font-bold" scope="col">
                        {texts.vatInside}
                    </th>
                </tr>
            </thead>
            <tbody>
                {rates.map((rate) => (
                    <tr key={`${rate.part}:${rate.vatRate}`}>
                        <td className="text-start">
                            {rateLabel(rate, locale)}
                        </td>
                        <td className="text-end whitespace-nowrap">
                            {amountText(rate.baseCents, { locale })}
                        </td>
                        <td className="text-end whitespace-nowrap">
                            {amountText(rate.vatCents, { locale })}
                        </td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}
