import { amountText } from '@minomarkt/shared/amounts';
import type { Receipt } from '@minomarkt/shared/shapes/receipt';

import { rateLabel } from '../receipt/connector-data.ts';
import { RECEIPT_TEXTS } from '../receipt/texts.ts';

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
