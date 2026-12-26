import type { Receipt } from '@minomarkt/shared/shapes/receipt';
import { DocumentKind } from '@minomarkt/shared/values/order';

import { buyerRows } from '../receipt/connector-data.ts';
import { DOCUMENT_NAMES } from '../receipt/texts.ts';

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
